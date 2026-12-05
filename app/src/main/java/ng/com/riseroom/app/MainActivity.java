package ng.com.riseroom.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import java.io.File;
import java.util.Locale;

public class MainActivity extends Activity {

    static final String START_URL = "https://riseroom.com.ng/app/index.html";
    private static final int BG = 0xFF081528;
    private static final int PICK_FILE = 41;

    /** Closes an open menu sheet or dialog on the page. Returns true if it closed one. */
    private static final String CLOSE_OPEN_SHEET_JS =
            "(function(){try{" +
            "var b=document.querySelector('.ap-sheet:not([hidden]) [data-sheet-close]');" +
            "if(b){b.click();return true}" +
            "var tp=document.querySelector('.tp-wrap .tp-x');if(tp&&tp.offsetParent){tp.click();return true}" +
            "if(window.rrAppBack&&window.rrAppBack())return true;" +
            "var d=document.querySelector('dialog[open]');if(d){d.close();return true}" +
            "}catch(e){}return false})()";

    private WebView web;
    private LocalSite site;
    private DataSaver saver;
    private PlayBilling billing;
    private NativeBridge bridge;
    private PlayExtras play;
    private IntroView intro;
    private ValueCallback<Uri[]> fileCallback;
    private String failedUrl;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        // Draw behind the status and navigation bars, then pad the page so nothing hides under them.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        web = new WebView(this);
        web.setBackgroundColor(BG);
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        intro = new IntroView(this);
        root.addView(intro, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (state == null) intro.start(); else intro.setVisibility(View.GONE);
        // Never keep the intro longer than 7 seconds, even on a very slow phone.
        root.postDelayed(this::hideIntro, 7000);

        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), root);
        bars.setAppearanceLightStatusBars(false);     // white icons on the dark blue
        bars.setAppearanceLightNavigationBars(false);

        site = new LocalSite(getAssets());
        saver = new DataSaver(new File(getFilesDir(), "saved-web-files"));

        setUpWebView();
        MediaService.page = new java.lang.ref.WeakReference<>(this);
        billing = new PlayBilling(this, web);
        web.addJavascriptInterface(billing, "RiseroomBilling"); // Google Play wallet top-ups
        bridge = new NativeBridge(this, web);
        bridge.setOnReady(this::hideIntro);
        web.addJavascriptInterface(bridge, "RiseroomNative");   // share, notifications
        PushService.createChannel(this);
        play = new PlayExtras(this);
        play.onStart();
        setUpBackButton();

        if (state != null && web.restoreState(state) != null) return;
        openFromIntent(getIntent());
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void setUpWebView() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);            // keeps people signed in
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // The next Listen & Earn song must start by itself (also in the background). Nothing autoplays on its own:
        // songs only load when someone presses play, so data use stays the same.
        s.setMediaPlaybackRequiresUserGesture(false);
        // Behave like an app: no zooming, and system font size can't break the layout (up to 115%).
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setUseWideViewPort(false);
        s.setLoadWithOverviewMode(false);
        s.setTextZoom(Math.min(115, Math.max(100, s.getTextZoom())));
        s.setSupportMultipleWindows(false);      // "open in new tab" links stay in the app
        s.setUserAgentString(s.getUserAgentString() + " RiseroomApp/" + BuildConfigHelper.versionName(this));

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, true); // card payment pages need this

        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, ua, disposition, mime, length) -> openOutside(Uri.parse(url)));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    }

    /** Fades the opening animation away once the page is showing. */
    void hideIntro() {
        if (intro != null && intro.getVisibility() == View.VISIBLE) intro.finish(null);
    }

    // ---------- Opening links ----------

    private void openFromIntent(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data != null && "https".equals(data.getScheme()) && LocalSite.isOurHost(data.getHost())) {
            web.loadUrl(toNewApp(data).toString()); // e.g. Google sign-in coming back, a push link, a shortcut
        } else {
            web.loadUrl(START_URL);
        }
    }

    /** Links to the old artist portal open the new app instead, keeping ?tab=… and the sign-in details. */
    static Uri toNewApp(Uri u) {
        String path = u.getPath() == null ? "" : u.getPath();
        if (!path.startsWith("/artist-portal")) return u;
        return u.buildUpon().path("/app/index.html").build();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent.getData() != null) openFromIntent(intent);
    }

    /** Sites that open inside the app: Riseroom itself, DEE RECORDS, the database and payments. */
    private static boolean opensInApp(String host) {
        if (host == null) return false;
        host = host.toLowerCase(Locale.ROOT);
        return LocalSite.isOurHost(host)
                || host.equals("deerecords.com.ng") || host.equals("www.deerecords.com.ng")
                || host.endsWith(".supabase.co")
                || host.equals("flutterwave.com") || host.endsWith(".flutterwave.com")
                || host.endsWith(".ravepay.co")
                || host.endsWith(".paystack.com") || host.endsWith(".paystack.co");
    }

    private boolean handleLink(WebResourceRequest req) {
        Uri u = req.getUrl();
        String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("http") && !scheme.equals("https")) {
            openOutside(u);             // tel:, mailto:, whatsapp:, intent: ...
            return true;
        }
        String host = u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.ROOT);
        // Google doesn't allow its sign-in page inside apps, so it opens in the browser.
        // After sign-in, the link back to riseroom.com.ng opens the app again.
        if (host.equals("accounts.google.com")) {
            openOutside(u);
            return true;
        }
        if (LocalSite.isOurHost(host) && u.getPath() != null && u.getPath().startsWith("/artist-portal")) {
            web.loadUrl(toNewApp(u).toString());
            return true;
        }
        if (opensInApp(host)) return false;
        // Steps inside a payment (for example a bank's card check page) happen by
        // redirect, not by a tap, so they stay in the app. Links someone taps to
        // Instagram, X, YouTube and so on open in their own apps.
        if (req.isRedirect() || !req.hasGesture()) return false;
        openOutside(u);
        return true;
    }

    private void openOutside(Uri u) {
        try {
            Intent i;
            if ("intent".equalsIgnoreCase(u.getScheme())) {
                i = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME);
                i.addCategory(Intent.CATEGORY_BROWSABLE);
                i.setComponent(null);
                i.setSelector(null);
                try {
                    startActivity(i);
                } catch (ActivityNotFoundException e) {
                    String fallback = i.getStringExtra("browser_fallback_url");
                    if (fallback != null) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(fallback)));
                    else throw e;
                }
                return;
            }
            i = new Intent(Intent.ACTION_VIEW, u);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this, R.string.cant_open_link, Toast.LENGTH_SHORT).show();
        }
    }

    // ---------- Back button ----------

    private void setUpBackButton() {
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        goBack(); // Android 12 and older
    }

    private void goBack() {
        web.evaluateJavascript(CLOSE_OPEN_SHEET_JS, closed -> {
            if ("true".equals(closed)) return;
            if (web.canGoBack()) web.goBack();
            else moveTaskToBack(true); // keep the app ready in the background
        });
    }

    // ---------- File uploads (songs, cover art, photos) ----------

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_FILE || fileCallback == null) return;
        Uri[] picked = null;
        if (result == RESULT_OK && data != null) {
            ClipData many = data.getClipData();
            if (many != null && many.getItemCount() > 0) {
                picked = new Uri[many.getItemCount()];
                for (int i = 0; i < many.getItemCount(); i++) picked[i] = many.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                picked = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(picked);
        fileCallback = null;
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == NativeBridge.NOTIFY_PERMISSION_REQUEST && bridge != null) {
            bridge.onPermissionResult(results.length > 0 && results[0] == android.content.pm.PackageManager.PERMISSION_GRANTED);
        }
    }

    // ---------- Lifecycle ----------

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (billing != null) billing.resume();
        if (play != null) play.onResume();
        if (bridge != null && bridge.notificationsAllowed()) bridge.fetchToken();
    }

    /** Lock-screen / notification buttons, passed to the page's player. */
    void mediaAction(String what) {
        runOnUiThread(() -> {
            // The page may be asleep while the music is paused in the background: wake it first,
            // otherwise Play on the lock screen does nothing.
            if (web != null) { web.onResume(); web.resumeTimers(); }
            if (web != null) web.evaluateJavascript("window.rrMediaAction&&window.rrMediaAction(" + org.json.JSONObject.quote(what) + ")", null);
        });
    }

    @Override
    protected void onPause() {
        // Keep the page running while music plays in the background.
        if (!MediaService.playing && !MediaService.hasSong) web.onPause();
        CookieManager.getInstance().flush();
        if (bridge != null) bridge.persistSaved();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (billing != null) billing.destroy();
        try { startService(new Intent(this, MediaService.class).setAction(MediaService.ACT_STOP)); } catch (Exception ignored) { }
        if (web != null) {
            ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
        }
        super.onDestroy();
    }

    // ---------- WebView behaviour ----------

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            WebResourceResponse r = site.serve(req);         // site files packed in the app
            if (r != null) return r;
            if (DataSaver.skip(req)) return DataSaver.skipped();
            return saver.get(req);                           // fonts and libraries saved on the phone
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return handleLink(req);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            // The page says when it's ready (sign-in or dashboard showing); this is a fallback.
            view.postDelayed(MainActivity.this::hideIntro, 2500);
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            if (!url.startsWith("data:")) failedUrl = null;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
            if (!req.isForMainFrame()) return;
            failedUrl = req.getUrl().toString();
            view.loadDataWithBaseURL("https://riseroom.com.ng/", OfflinePage.html(failedUrl),
                    "text/html", "utf-8", null);
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // The page crashed (often low memory). Start fresh instead of closing the app.
            recreate();
            return true;
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                         FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                Intent pick = params.createIntent();
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                startActivityForResult(Intent.createChooser(pick, getString(R.string.choose_file)), PICK_FILE);
                return true;
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                Toast.makeText(MainActivity.this, R.string.no_file_app, Toast.LENGTH_SHORT).show();
                return false;
            }
        }

        @Override
        public void onPermissionRequest(PermissionRequest request) {
            // The site doesn't use the camera or microphone, so the app doesn't ask for them.
            request.deny();
        }
    }
}
