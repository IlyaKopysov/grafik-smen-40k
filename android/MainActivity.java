package app.smena.quest;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String BASE = "https://appassets.androidplatform.net/assets/";
    private static final int EXPORT = 10, IMPORT = 11;
    private static final int MAX_BACKUP = 8 * 1024 * 1024;
    private WebView web;
    private String pendingBackup;
    private ValueCallback<Uri[]> pendingImport;

    @SuppressWarnings("deprecation") @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff10101d);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        web.setBackgroundColor(0xff10101d);
        WebSettings settings = web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        web.setWebViewClient(new LocalClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,
                    ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingImport != null) {
                    callback.onReceiveValue(null);
                    return true;
                }
                pendingImport = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*")
                    .putExtra(Intent.EXTRA_MIME_TYPES,
                        new String[]{"application/json", "text/plain", "application/octet-stream"});
                try {
                    startActivityForResult(pick, IMPORT);
                } catch (RuntimeException error) {
                    pendingImport = null;
                    callback.onReceiveValue(null);
                    message("Не удалось открыть список файлов.");
                }
                return true;
            }
        });
        web.addJavascriptInterface(new BackupBridge(), "AndroidBackup");
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        web.loadUrl(BASE + "index.html");
    }

    // Intercept only immutable files packaged in the APK. No network permission.
    private final class LocalClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req) {
            return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req) {
            Uri uri = req.getUrl();
            if ("GET".equals(req.getMethod()) && uri.toString().startsWith(BASE)) {
                String path = uri.getPath().substring("/assets/".length());
                if (path.matches("[A-Za-z0-9._/-]+") && !path.contains("..")
                        && !path.startsWith("/") && (!req.isForMainFrame() || "index.html".equals(path))) {
                    String extension = path.substring(path.lastIndexOf('.') + 1);
                    String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
                    if ("js".equals(extension)) mime = "application/javascript";
                    if ("css".equals(extension)) mime = "text/css";
                    if ("svg".equals(extension)) mime = "image/svg+xml";
                    if ("woff2".equals(extension)) mime = "font/woff2";
                    if ("webmanifest".equals(extension)) mime = "application/manifest+json";
                    if (mime == null) mime = "application/octet-stream";
                    String encoding = (mime.startsWith("text/") || "js".equals(extension)) ? "UTF-8" : null;
                    try {
                        return new WebResourceResponse(mime, encoding, 200, "OK",
                            Collections.singletonMap("Cache-Control", "no-store"), getAssets().open(path));
                    } catch (IOException ignored) { }
                }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private final class BackupBridge {
        // UTC at boot = reference UTC minus elapsedRealtime at that same instant.
        // The offset survives process restarts, including time spent in deep sleep.
        private static final long NO_ANCHOR = Long.MIN_VALUE;
        private long bootEpoch = NO_ANCHOR;
        private int bootCount = -1;
        private SharedPreferences clockPrefs;
        private long nextNetworkCheck;

        private void restoreClock() {
            try {
                bootCount = Settings.Global.getInt(getContentResolver(), Settings.Global.BOOT_COUNT, -1);
                if (bootCount < 0) return;
                clockPrefs = getSharedPreferences("shift_clock", MODE_PRIVATE);
                if (clockPrefs.getInt("boot", -1) == bootCount) {
                    bootEpoch = clockPrefs.getLong("epoch", NO_ANCHOR);
                }
            } catch (RuntimeException unavailable) {
                // Without a reliable boot ID or storage, keep an in-memory anchor only.
                clockPrefs = null;
            }
        }

        private void anchorClock(long utc, long elapsed) {
            bootEpoch = utc - elapsed;
            if (clockPrefs == null) return;
            try {
                clockPrefs.edit().putInt("boot", bootCount).putLong("epoch", bootEpoch).apply();
            } catch (RuntimeException unavailable) {
                clockPrefs = null;
            }
        }

        @JavascriptInterface public synchronized long trustedNow() {
            if (bootEpoch == NO_ANCHOR) restoreClock();
            long elapsed = SystemClock.elapsedRealtime();
            if (Build.VERSION.SDK_INT >= 33 && elapsed >= nextNetworkCheck) {
                // Android supplies its last network sync without an app network request.
                nextNetworkCheck = elapsed + 30_000L;
                try {
                    long utc = SystemClock.currentNetworkTimeClock().millis();
                    elapsed = SystemClock.elapsedRealtime();
                    // Ignore subsecond jitter to avoid rewriting preferences on every sync.
                    if (utc > 0 && (bootEpoch == NO_ANCHOR
                            || Math.abs(utc - elapsed - bootEpoch) >= 1_000L)) {
                        anchorClock(utc, elapsed);
                    }
                } catch (RuntimeException unavailable) {
                    // Devices may not have synchronized yet after a reboot.
                }
            }
            if (bootEpoch == NO_ANCHOR) anchorClock(System.currentTimeMillis(), elapsed);
            return bootEpoch + elapsed;
        }

        @JavascriptInterface public void save(String json) {
            runOnUiThread(() -> {
                if (pendingBackup != null || isFinishing() || isDestroyed()) return;
                if (json == null || json.isEmpty() || json.length() > MAX_BACKUP) {
                    message("Проверь размер резервной копии.");
                    return;
                }
                pendingBackup = json;
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json")
                    .putExtra(Intent.EXTRA_TITLE, "smena-" + java.time.LocalDate.now() + ".json");
                try {
                    startActivityForResult(save, EXPORT);
                } catch (RuntimeException error) {
                    pendingBackup = null;
                    message("Не удалось выбрать место для копии.");
                }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri target = result == RESULT_OK && data != null ? data.getData() : null;
        boolean valid = target != null && "content".equals(target.getScheme());
        if (request == IMPORT && pendingImport != null) {
            ValueCallback<Uri[]> callback = pendingImport;
            pendingImport = null;
            callback.onReceiveValue(valid ? new Uri[]{target} : null);
        } else if (request == EXPORT) {
            String json = pendingBackup;
            pendingBackup = null;
            if (!valid) return;
            if (json == null) {
                message("Повтори сохранение копии.");
                return;
            }
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(json.getBytes(StandardCharsets.UTF_8));
                } catch (IOException | RuntimeException error) {
                    message("Не удалось записать копию.");
                    return;
                }
                message("Копия сохранена.");
            }).start();
        }
    }

    private void message(String text) {
        runOnUiThread(() -> Toast.makeText(getApplicationContext(), text, Toast.LENGTH_SHORT).show());
    }
    private void back() {
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');"
            + "if(!d)return !!(window.returnToCalendar&&window.returnToCalendar());if(d.requestClose)d.requestClose();else d.close();return true;})()",
            handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); web.evaluateJavascript("if (window.tick) window.tick()", null); }
    @Override protected void onDestroy() {
        if (pendingImport != null) pendingImport.onReceiveValue(null);
        web.removeJavascriptInterface("AndroidBackup");
        ((FrameLayout)web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}

