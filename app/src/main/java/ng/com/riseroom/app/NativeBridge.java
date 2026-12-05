package ng.com.riseroom.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.content.ContextCompat;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Phone features the page can use through window.RiseroomNative:
 * share sheet, push notification token and permission, and app information.
 */
final class NativeBridge {

    static final int NOTIFY_PERMISSION_REQUEST = 52;

    private final Activity activity;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private Runnable onReady;

    void setOnReady(Runnable r) {
        onReady = r;
    }

    /** The page calls this when the sign-in screen or dashboard is showing. */
    @JavascriptInterface
    public void ready() {
        if (onReady != null) main.post(onReady);
    }

    NativeBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
    }

    private boolean pageIsOurs() {
        final String[] url = new String[1];
        CountDownLatch done = new CountDownLatch(1);
        main.post(() -> {
            url[0] = web.getUrl();
            done.countDown();
        });
        try {
            done.await(1, TimeUnit.SECONDS);
        } catch (InterruptedException ignored) {
        }
        if (url[0] == null) return false;
        Uri u = Uri.parse(url[0]);
        return "https".equals(u.getScheme()) && LocalSite.isOurHost(u.getHost());
    }

    @JavascriptInterface
    public String version() {
        return BuildConfigHelper.versionName(activity);
    }

    /** The page tells the app what is playing, for lock-screen controls and background play. */
    @JavascriptInterface
    public void mediaState(boolean playing, String title, String artist, boolean hasSong) {
        if (!pageIsOurs()) return;
        MediaService.update(activity.getApplicationContext(), playing, title, artist, hasSong);
    }

    /** Cover art for the lock screen and notification (a small JPEG, base64). */
    @JavascriptInterface
    public void mediaArt(String base64) {
        if (!pageIsOurs() || base64 == null || base64.length() > 1500000) return;
        try {
            byte[] b = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
            android.graphics.Bitmap bm = android.graphics.BitmapFactory.decodeByteArray(b, 0, b.length);
            if (bm != null) MediaService.setArt(activity.getApplicationContext(), bm);
        } catch (Exception ignored) { }
    }

    /** Shows a system notification (used for live alerts while the app is in the background). */
    @JavascriptInterface
    public void notify(String title, String body, String url) {
        if (!pageIsOurs()) return;
        PushService.show(activity.getApplicationContext(), title == null ? "Riseroom" : title, body == null ? "" : body, url);
    }

    /** Megabytes the app has saved this week by loading from the phone. */
    @JavascriptInterface
    public double savedMB() {
        android.content.SharedPreferences p = activity.getSharedPreferences(PushService.PREFS, Activity.MODE_PRIVATE);
        long week = System.currentTimeMillis() / (7L * 24 * 60 * 60 * 1000);
        long base = p.getLong("saved_week", -1) == week ? p.getLong("saved_bytes", 0) : 0;
        return Math.round((base + LocalSite.SAVED.get()) / 104857.6) / 10.0;
    }

    /** Called when the app goes to the background: keeps this week's total. */
    void persistSaved() {
        android.content.SharedPreferences p = activity.getSharedPreferences(PushService.PREFS, Activity.MODE_PRIVATE);
        long week = System.currentTimeMillis() / (7L * 24 * 60 * 60 * 1000);
        long base = p.getLong("saved_week", -1) == week ? p.getLong("saved_bytes", 0) : 0;
        p.edit().putLong("saved_week", week).putLong("saved_bytes", base + LocalSite.SAVED.getAndSet(0)).apply();
    }

    /** Opens the phone's share sheet (WhatsApp, Instagram, SMS ...). */
    @JavascriptInterface
    public void share(String title, String text, String url) {
        if (!pageIsOurs()) return;
        StringBuilder msg = new StringBuilder();
        if (text != null && !text.isEmpty()) msg.append(text);
        if (url != null && !url.isEmpty()) {
            if (msg.length() > 0) msg.append("\n");
            msg.append(url);
        }
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, msg.toString());
        if (title != null && !title.isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
        main.post(() -> {
            try {
                activity.startActivity(Intent.createChooser(send, title == null || title.isEmpty() ? "Share" : title));
            } catch (Exception ignored) {
            }
        });
    }

    /** True when the app is allowed to show notifications. */
    @JavascriptInterface
    public boolean notificationsAllowed() {
        if (Build.VERSION.SDK_INT < 33) return true;
        return ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
    }

    /** Asks for notification permission once (Android 13+), then fetches the push token. */
    @JavascriptInterface
    public void enableNotifications() {
        if (!pageIsOurs()) return;
        main.post(() -> {
            if (Build.VERSION.SDK_INT >= 33 && !notificationsAllowed()) {
                activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        NOTIFY_PERMISSION_REQUEST);
            } else {
                fetchToken();
            }
        });
    }

    /** Called by MainActivity after the permission answer. */
    void onPermissionResult(boolean granted) {
        fetchToken();
        emit("notifications", "{\"allowed\":" + granted + "}");
    }

    /** Gets this phone's push token from Firebase and hands it to the page. */
    void fetchToken() {
        if (FirebaseApp.getApps(activity).isEmpty()) return; // google-services.json not added yet
        try {
            FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token -> {
                if (token == null) return;
                activity.getSharedPreferences(PushService.PREFS, Activity.MODE_PRIVATE)
                        .edit().putString(PushService.KEY_TOKEN, token).apply();
                emit("pushToken", "{\"token\":" + JSONObject.quote(token) + "}");
            });
        } catch (Exception ignored) {
        }
    }

    private void emit(String type, String json) {
        main.post(() -> web.evaluateJavascript(
                "window.rrNativeEvent&&window.rrNativeEvent(" + JSONObject.quote(type) + "," + json + ")", null));
    }
}
