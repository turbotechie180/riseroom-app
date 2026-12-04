package ng.com.riseroom.app;

import android.text.TextUtils;

/** Shown when a page that isn't packed in the app can't load (no internet). */
final class OfflinePage {
    static String html(String retryUrl) {
        String url = TextUtils.htmlEncode(retryUrl == null ? MainActivity.START_URL : retryUrl);
        return "<!doctype html><html><head><meta charset=utf-8>"
            + "<meta name=viewport content='width=device-width,initial-scale=1'>"
            + "<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;"
            + "background:#081528;color:#f3f0e8;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}"
            + "h1{font-size:22px;margin:0 0 8px}p{color:#a9b4c6;line-height:1.5;margin:0 0 24px}"
            + "a{display:inline-block;padding:14px 28px;border-radius:14px;background:#e2c06b;color:#1a1405;"
            + "font-weight:700;text-decoration:none}</style></head><body><div>"
            + "<h1>You're offline</h1><p>Check your data or Wi-Fi, then try again.</p>"
            + "<a href='" + url + "'>Try again</a> "
            + "<p style='margin-top:18px'><a style='background:transparent;color:#e2c06b;padding:8px' href='"
            + MainActivity.START_URL + "'>Go to my dashboard</a></p>"
            + "</div></body></html>";
    }
}
