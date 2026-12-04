package ng.com.riseroom.app;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Saves data on the outside files the site uses on every page: Google Fonts and the
 * Supabase library. Each one is downloaded once, kept on the phone, and reused for
 * 30 days, instead of being fetched again and again. If the phone is offline, the
 * saved copy is used even when it's older.
 *
 * It also skips the web push library, which can't work inside an app anyway.
 */
final class DataSaver {

    private static final long KEEP_MS = 30L * 24 * 60 * 60 * 1000;
    private static final int MAX_BYTES = 4 * 1024 * 1024;

    private static final String[] AD_HOSTS = {
            "bicea.org", "adsterra.com", "adsterratools.com", "highperformanceformat.com",
            "profitableratecpm.com", "effectiveratecpm.com", "effectivegatecpm.com",
            "googlesyndication.com", "doubleclick.net", "adservice.google.com",
            "propellerads.com", "monetag.com"
    };

    private final File dir;

    DataSaver(File dir) {
        this.dir = dir;
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
    }

    /** True for requests the app should answer with nothing, to save data. */
    static boolean skip(WebResourceRequest req) {
        Uri u = req.getUrl();
        String host = u.getHost();
        String path = u.getPath();
        if (host == null) return false;
        host = host.toLowerCase(Locale.ROOT);
        if ("www.gstatic.com".equals(host) && path != null && path.startsWith("/firebasejs/")) return true;
        // Ad networks: never loaded in the app (no ads, less data).
        for (String ad : AD_HOSTS) if (host.equals(ad) || host.endsWith("." + ad)) return true;
        return false;
    }

    static WebResourceResponse skipped() {
        return new WebResourceResponse("text/javascript", "utf-8",
                new ByteArrayInputStream("/* not used in the app */".getBytes(StandardCharsets.UTF_8)));
    }

    private static boolean saveable(Uri u) {
        String host = u.getHost();
        if (host == null) return false;
        host = host.toLowerCase(Locale.ROOT);
        if (host.equals("fonts.gstatic.com") || host.equals("fonts.googleapis.com")) return true;
        String path = u.getPath();
        return host.equals("cdn.jsdelivr.net") && path != null && path.startsWith("/npm/@supabase/");
    }

    WebResourceResponse get(WebResourceRequest req) {
        if (!"GET".equalsIgnoreCase(req.getMethod())) return null;
        Uri u = req.getUrl();
        if (!"https".equals(u.getScheme()) || !saveable(u)) return null;

        String key = sha1(u.toString());
        File body = new File(dir, key);
        File meta = new File(dir, key + ".meta");
        boolean have = body.isFile() && meta.isFile();

        if (have && System.currentTimeMillis() - body.lastModified() < KEEP_MS) {
            WebResourceResponse r = fromDisk(body, meta);
            if (r != null) return r;
        }

        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(u.toString()).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            Map<String, String> h = req.getRequestHeaders();
            if (h != null) {
                // Google Fonts picks the font format from the browser name, so pass it on.
                for (Map.Entry<String, String> e : h.entrySet()) {
                    String k = e.getKey();
                    if (k.equalsIgnoreCase("User-Agent") || k.equalsIgnoreCase("Accept")) {
                        c.setRequestProperty(k, e.getValue());
                    }
                }
            }
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            String type = c.getContentType();
            byte[] data = readAll(c.getInputStream());

            File tmp = new File(dir, key + ".tmp");
            try (OutputStream o = new FileOutputStream(tmp)) {
                o.write(data);
            }
            try (OutputStream o = new FileOutputStream(meta)) {
                o.write((type == null ? "" : type).getBytes(StandardCharsets.UTF_8));
            }
            //noinspection ResultOfMethodCallIgnored
            tmp.renameTo(body);
            return response(type, new ByteArrayInputStream(data));
        } catch (Exception e) {
            // Offline or slow: use the older saved copy if there is one.
            if (have) return fromDisk(body, meta);
            return null; // let the WebView try by itself
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static WebResourceResponse fromDisk(File body, File meta) {
        try {
            String type = new String(readAll(new FileInputStream(meta)), StandardCharsets.UTF_8);
            LocalSite.SAVED.addAndGet(body.length());
            return response(type, new FileInputStream(body));
        } catch (IOException e) {
            return null;
        }
    }

    private static WebResourceResponse response(String contentType, InputStream in) {
        String mime = "application/octet-stream";
        String charset = null;
        if (contentType != null && !contentType.isEmpty()) {
            String[] parts = contentType.split(";");
            mime = parts[0].trim();
            for (int i = 1; i < parts.length; i++) {
                String p = parts[i].trim();
                if (p.toLowerCase(Locale.ROOT).startsWith("charset=")) charset = p.substring(8);
            }
        }
        WebResourceResponse r = new WebResourceResponse(mime, charset, in);
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*"); // fonts need this to load
        r.setResponseHeaders(h);
        return r;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = i.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > MAX_BYTES) throw new IOException("too big");
            }
            return out.toByteArray();
        }
    }

    private static String sha1(String s) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-1").digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder b = new StringBuilder();
            for (byte x : d) b.append(String.format("%02x", x));
            return b.toString();
        } catch (Exception e) {
            return Integer.toHexString(s.hashCode());
        }
    }
}
