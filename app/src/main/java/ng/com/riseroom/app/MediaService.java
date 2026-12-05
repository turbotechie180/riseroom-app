package ng.com.riseroom.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;

import java.lang.ref.WeakReference;

/**
 * Keeps Listen & Earn music playing when the phone is locked or another app is open,
 * with play / pause / next controls on the lock screen and in the notification shade.
 * The music itself plays in the app's page; this service keeps it alive and passes the
 * buttons back to the page. (Earnings still only count while Riseroom is open.)
 */
public class MediaService extends Service {

    static final String CHANNEL = "riseroom_player";
    static final int NOTE_ID = 7;
    static final String ACT_PLAY = "rr.play", ACT_PAUSE = "rr.pause", ACT_NEXT = "rr.next", ACT_STOP = "rr.stop", ACT_UPDATE = "rr.update";

    /** The screen showing the page, so buttons can reach it. */
    static WeakReference<MainActivity> page = new WeakReference<>(null);
    static volatile boolean playing;
    static volatile boolean running;
    static volatile String title = "", artist = "";
    static volatile boolean hasSong;
    static volatile android.graphics.Bitmap art;

    /** New cover art from the page: shown on the lock screen and in the notification. */
    static void setArt(Context c, android.graphics.Bitmap bm) {
        art = bm;
        if (running) {
            try { c.startService(new Intent(c, MediaService.class).setAction(ACT_UPDATE)); } catch (Exception ignored) { }
        }
    }

    private MediaSession session;

    /** Called by the page whenever the song or play state changes. */
    static void update(Context c, boolean isPlaying, String t, String a, boolean hasSong) {
        playing = isPlaying;
        if (t != null && !t.equals(title)) art = null; // new song: old cover goes
        MediaService.hasSong = hasSong;
        title = t == null ? "" : t;
        artist = a == null ? "" : a;
        if (!hasSong && !running) return;
        Intent i = new Intent(c, MediaService.class).setAction(hasSong ? ACT_UPDATE : ACT_STOP);
        try {
            // Once running, the service just gets the update (allowed even from the background).
            if (running || !(hasSong && isPlaying)) c.startService(i);
            else if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        } catch (Exception ignored) {
            // Android may refuse to start it from the background; the music keeps going in the page.
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        running = true;
        session = new MediaSession(this, "Riseroom");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { send("play"); }
            @Override public void onPause() { send("pause"); }
            @Override public void onSkipToNext() { send("next"); }
            @Override public void onStop() { send("stop"); }
        });
        session.setActive(true);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Music player", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Listen & Earn playback controls");
            ch.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (ACT_PLAY.equals(a)) send("play");
        else if (ACT_PAUSE.equals(a)) send("pause");
        else if (ACT_NEXT.equals(a)) send("next");
        else if (ACT_STOP.equals(a)) {
            send("stop");
            playing = false;
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }
        show();
        return START_NOT_STICKY;
    }

    private void show() {
        MediaMetadata.Builder mb = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, "Riseroom · Listen & Earn");
        android.graphics.Bitmap cover = art;
        if (cover != null) {
            mb.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, cover);
            mb.putBitmap(MediaMetadata.METADATA_KEY_ART, cover);
            mb.putBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON, cover);
        }
        session.setMetadata(mb.build());
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                        | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_STOP)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
                .build());

        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(title.isEmpty() ? "Riseroom" : title)
                .setContentText(artist)
                .setSubText("Listen & Earn")
                .setContentIntent(tap)
                .setDeleteIntent(action(ACT_STOP, 5))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(playing)
                .setColor(0xFFE2C06B)
                .setLargeIcon(cover)
                .addAction(new Notification.Action.Builder(Icon.createWithResource(this, playing ? R.drawable.ic_pause : R.drawable.ic_play),
                        playing ? "Pause" : "Play", action(playing ? ACT_PAUSE : ACT_PLAY, 2)).build())
                .addAction(new Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_next), "Next", action(ACT_NEXT, 3)).build())
                .addAction(new Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_close), "Stop", action(ACT_STOP, 4)).build())
                .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1));
        Notification n = b.build();
        try {
            // Always become a foreground service first (Android requires it after startForegroundService),
            // then step back if the music is paused.
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(NOTE_ID, n);
            if (!playing) {
                // Paused: keep the controls but let Android stop the service if it needs to.
                if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH); else stopForeground(false);
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (nm != null) nm.notify(NOTE_ID, n);
            }
        } catch (Exception ignored) {
        }
    }

    private PendingIntent action(String act, int code) {
        return PendingIntent.getService(this, code, new Intent(this, MediaService.class).setAction(act),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private void send(String what) {
        MainActivity m = page.get();
        if (m != null) m.mediaAction(what);
    }

    @Override
    public void onDestroy() {
        running = false;
        if (session != null) session.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
