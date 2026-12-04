package ng.com.riseroom.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * Push notifications. They arrive even when the app is closed.
 *
 * Messages are sent by your existing push system through Firebase (project dee-artists).
 * A message can carry a link (data "url" or "link"); tapping the notification opens
 * that Riseroom page in the app, for example the wallet.
 */
public class PushService extends FirebaseMessagingService {

    static final String CHANNEL_ID = "riseroom_alerts";
    static final String PREFS = "riseroom";
    static final String KEY_TOKEN = "push_token";

    /** Creates the notification channel (Android 8+). Safe to call many times. */
    static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL_ID,
                c.getString(R.string.channel_name), NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(c.getString(R.string.channel_desc));
        ch.enableVibration(true);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.createNotificationChannel(ch);
    }

    @Override
    public void onNewToken(String token) {
        // Saved here; the page sends it to the database for the signed-in account.
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_TOKEN, token).apply();
    }

    @Override
    public void onMessageReceived(RemoteMessage msg) {
        Map<String, String> data = msg.getData();
        String title = null, body = null;
        RemoteMessage.Notification n = msg.getNotification();
        if (n != null) {
            title = n.getTitle();
            body = n.getBody();
        }
        if (title == null) title = data.get("title");
        if (body == null) body = data.get("body");
        if (title == null && body == null) return;

        String link = data.get("url");
        if (link == null) link = data.get("link");
        if (link == null && n != null && n.getLink() != null) link = n.getLink().toString();
        show(this, title == null ? getString(R.string.app_name) : title, body == null ? "" : body, link);
    }

    static void show(Context c, String title, String body, String link) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c,
                Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        createChannel(c);
        Intent open = new Intent(c, MainActivity.class)
                .setAction(Intent.ACTION_VIEW)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Uri target = safeLink(link);
        if (target != null) open.setData(target);
        PendingIntent tap = PendingIntent.getActivity(c, (int) System.currentTimeMillis(), open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(0xFFE2C06B)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(tap);
        try {
            NotificationManagerCompat.from(c).notify((int) (System.currentTimeMillis() % Integer.MAX_VALUE), b.build());
        } catch (SecurityException ignored) {
        }
    }

    /** Only Riseroom links open in the app; anything else opens the dashboard. */
    static Uri safeLink(String link) {
        if (link == null || link.isEmpty()) return null;
        Uri u = Uri.parse(link.startsWith("/") ? "https://riseroom.com.ng" + link : link);
        if (!"https".equals(u.getScheme()) || !LocalSite.isOurHost(u.getHost())) {
            // A bare page name like "artist-portal.html?tab=wallet"
            if (u.getScheme() == null) return Uri.parse("https://riseroom.com.ng/" + link);
            return null;
        }
        return u;
    }
}
