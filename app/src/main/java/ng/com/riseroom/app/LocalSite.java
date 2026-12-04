package ng.com.riseroom.app;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Serves the Riseroom website from the files packed inside the app.
 *
 * The WebView still thinks it is on https://riseroom.com.ng, so login, Supabase,
 * Flutterwave and every other feature work exactly as on the website. But pages,
 * scripts, styles and images come from the phone, so they cost no data.
 * Anything not packed in the app (for example pages that live on deerecords.com.ng)
 * falls through to the internet as normal.
 */
final class LocalSite {

    static final Set<String> HOSTS = new HashSet<>();
    static {
        HOSTS.add("riseroom.com.ng");
        HOSTS.add("www.riseroom.com.ng");
    }

    private static final String ROOT = "site";
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html");
        MIME.put("htm", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("mjs", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("webmanifest", "application/manifest+json");
        MIME.put("xml", "application/xml");
        MIME.put("txt", "text/plain");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("webp", "image/webp");
        MIME.put("gif", "image/gif");
        MIME.put("ico", "image/x-icon");
        MIME.put("woff", "font/woff");
        MIME.put("woff2", "font/woff2");
        MIME.put("ttf", "font/ttf");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("mp4", "video/mp4");
    }

    /** Ad scripts the website uses. The app answers them with nothing. */
    private static final Set<String> AD_SCRIPTS = new HashSet<>(java.util.Arrays.asList(
            "assets/auth-ads.js", "assets/wallet-ads.js", "assets/artist-native-ads.js", "assets/release-ads.js"));

    /** Bytes served from the phone instead of the internet (shown as "data saved"). */
    static final java.util.concurrent.atomic.AtomicLong SAVED = new java.util.concurrent.atomic.AtomicLong();

    private final AssetManager assets;
    private volatile Set<String> files;

    LocalSite(AssetManager assets) {
        this.assets = assets;
    }

    static boolean isOurHost(String host) {
        return host != null && HOSTS.contains(host.toLowerCase(Locale.ROOT));
    }

    WebResourceResponse serve(WebResourceRequest req) {
        if (!"GET".equalsIgnoreCase(req.getMethod())) return null;
        Uri u = req.getUrl();
        if (!"https".equals(u.getScheme()) || !isOurHost(u.getHost())) return null;

        String path = u.getPath();
        if (path == null || path.isEmpty() || path.equals("/")) path = "/index.html";
        if (path.endsWith("/")) path += "index.html";
        if (path.contains("..")) return null;
        String rel = path.substring(1);

        // The website's offline service worker isn't needed in the app (the files are
        // already on the phone). Answering "not found" makes the page skip it quietly.
        if (rel.equals("sw.js")) return empty(404, "text/javascript");

        // No ads in the app.
        if (AD_SCRIPTS.contains(rel)) return emptyScript();

        String file = resolve(rel);
        if (file == null) return null; // not packed: load from the internet

        try {
            InputStream in = new java.io.FilterInputStream(assets.open(ROOT + "/" + file)) {
                @Override
                public int read(byte[] b, int off, int len) throws IOException {
                    int n = super.read(b, off, len);
                    if (n > 0) SAVED.addAndGet(n);
                    return n;
                }
            };
            String mime = mimeOf(file);
            boolean text = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("xml");
            WebResourceResponse res = new WebResourceResponse(mime, text ? "utf-8" : null, in);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            h.put("X-Content-Type-Options", "nosniff");
            res.setResponseHeaders(h);
            return res;
        } catch (IOException e) {
            return null;
        }
    }

    /** Finds the packed file for a path. "artist-portal" also finds "artist-portal.html". */
    private String resolve(String rel) {
        Set<String> all = list();
        if (all.contains(rel)) return rel;
        String last = rel.substring(rel.lastIndexOf('/') + 1);
        if (!last.contains(".") && all.contains(rel + ".html")) return rel + ".html";
        return null;
    }

    private Set<String> list() {
        Set<String> f = files;
        if (f != null) return f;
        synchronized (this) {
            if (files == null) {
                Set<String> out = new HashSet<>();
                walk("", out);
                files = out;
            }
            return files;
        }
    }

    private void walk(String dir, Set<String> out) {
        try {
            String base = dir.isEmpty() ? ROOT : ROOT + "/" + dir;
            String[] names = assets.list(base);
            if (names == null) return;
            for (String n : names) {
                String rel = dir.isEmpty() ? n : dir + "/" + n;
                String[] kids = assets.list(ROOT + "/" + rel);
                if (kids != null && kids.length > 0) walk(rel, out);
                else out.add(rel);
            }
        } catch (IOException ignored) {
        }
    }

    static String mimeOf(String name) {
        int dot = name.lastIndexOf('.');
        String ext = dot < 0 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
        String m = MIME.get(ext);
        return m != null ? m : "application/octet-stream";
    }

    static WebResourceResponse emptyScript() {
        return new WebResourceResponse("text/javascript", "utf-8",
                new ByteArrayInputStream("/* no ads in the Riseroom app */".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }

    static WebResourceResponse empty(int code, String mime) {
        return new WebResourceResponse(mime, "utf-8", code, code == 404 ? "Not Found" : "OK",
                new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }
}
