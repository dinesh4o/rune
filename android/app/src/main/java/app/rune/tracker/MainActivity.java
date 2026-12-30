package app.rune.tracker;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String LIVE_APP_ORIGIN = "https://rune-expense-tracker.vercel.app/";
    private View rootContainer;
    private boolean currentIsDark = false;
    private String pendingAuthUrl = null;
    private File pendingInstallApk = null;
    private volatile boolean isDownloadingApk = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Edge-to-edge safe insets with automatic double-IME guard so keyboards NEVER create a blank band
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        rootContainer = findViewById(android.R.id.content);

        if (rootContainer != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootContainer, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                boolean imeVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime()) || ime.bottom > 0;

                int[] loc = new int[2];
                view.getLocationOnScreen(loc);
                int rootHeight = view.getRootView() != null ? view.getRootView().getHeight() : 0;
                int alreadyResizedBottom = rootHeight > 0 ? Math.max(0, rootHeight - (loc[1] + view.getHeight())) : 0;
                int extraImeBottom = imeVisible ? Math.max(0, ime.bottom - alreadyResizedBottom) : 0;
                int bottomPad = imeVisible ? extraImeBottom : bars.bottom;

                view.setPadding(bars.left, bars.top, bars.right, bottomPad);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootContainer);
        }

        // Default to light theme system bars (dark icons on warm light #F7F7F5)
        applySystemBarTheme(false);

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setBackgroundColor(Color.parseColor("#F7F7F5"));
            webView.addJavascriptInterface(new RuneNativeBridge(), "RuneNative");
        }

        handleDeepLink(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleDeepLink(intent);
    }

    private void handleDeepLink(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if (!"app.rune.tracker".equals(data.getScheme()) || !"auth".equals(data.getHost())) {
            return;
        }

        final String rawUrl = data.toString();
        final String query = data.getEncodedQuery();
        final String fragment = data.getEncodedFragment();

        intent.setData(null);
        pendingAuthUrl = rawUrl;

        if (getBridge() == null || getBridge().getWebView() == null) {
            return;
        }

        final WebView webView = getBridge().getWebView();
        webView.post(() -> {
            String currentUrl = webView.getUrl();
            String quotedUrl = JSONObject.quote(rawUrl);

            if (currentUrl != null && currentUrl.startsWith("https://rune-expense-tracker.vercel.app")) {
                String js = "window.__runePendingAuthUrl = " + quotedUrl + ";"
                    + "window.dispatchEvent(new CustomEvent('rune:oauth-callback', { detail: " + quotedUrl + " }));";
                webView.evaluateJavascript(js, null);
                return;
            }

            pendingAuthUrl = null;
            StringBuilder target = new StringBuilder(LIVE_APP_ORIGIN);
            if (query != null && !query.isEmpty()) {
                target.append("?").append(query);
            }
            if (fragment != null && !fragment.isEmpty()) {
                target.append("#").append(fragment);
            }
            webView.loadUrl(target.toString());
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemBarTheme(currentIsDark);
        if (rootContainer != null) {
            ViewCompat.requestApplyInsets(rootContainer);
        }
        // Automatically resume APK installation right after the user enables "Install unknown apps"
        if (pendingInstallApk != null && pendingInstallApk.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls()) {
                File apkToInstall = pendingInstallApk;
                pendingInstallApk = null;
                launchSystemInstaller(apkToInstall);
            }
        }
    }

    private void emitApkProgress(String status, int percent, long downloadedBytes, long totalBytes, String message) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        try {
            JSONObject payload = new JSONObject();
            payload.put("status", status);
            payload.put("percent", percent);
            payload.put("downloadedBytes", downloadedBytes);
            payload.put("totalBytes", totalBytes);
            payload.put("message", message != null ? message : "");
            final String js = "window.dispatchEvent(new CustomEvent('rune:apk-progress', { detail: " + payload.toString() + " }));";
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(js, null);
                }
            });
        } catch (Exception ignored) {
            // Non-fatal
        }
    }

    private void launchSystemInstaller(File apkFile) {
        runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                    pendingInstallApk = apkFile;
                    emitApkProgress("permission", 100, apkFile.length(), apkFile.length(),
                        "Enable 'Allow from this source' for Rune, then return to finish installing.");
                    Intent settingsIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())
                    );
                    startActivity(settingsIntent);
                    return;
                }

                Uri apkUri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                emitApkProgress("installing", 100, apkFile.length(), apkFile.length(), "Opening installer…");
                startActivity(installIntent);
            } catch (Exception e) {
                emitApkProgress("error", 0, 0, 0, "Could not launch installer: " + e.getMessage());
            }
        });
    }

    private void applySystemBarTheme(boolean isDark) {
        currentIsDark = isDark;
        int bgColor = Color.parseColor(isDark ? "#07070A" : "#F7F7F5");
        getWindow().setStatusBarColor(bgColor);
        getWindow().setNavigationBarColor(bgColor);
        getWindow().getDecorView().setBackgroundColor(bgColor);
        if (rootContainer != null) {
            rootContainer.setBackgroundColor(bgColor);
        }
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(bgColor);
        }

        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }

    private class RuneNativeBridge {
        @JavascriptInterface
        public void setSystemBarsTheme(boolean isDark) {
            runOnUiThread(() -> applySystemBarTheme(isDark));
        }

        @JavascriptInterface
        public String getNativeVersion() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                return info.versionName != null ? info.versionName : "0.0.0";
            } catch (Exception e) {
                return "0.0.0";
            }
        }

        @JavascriptInterface
        public void downloadAndInstallApk(String apkUrl) {
            if (isDownloadingApk) return;
            if (apkUrl == null || !apkUrl.startsWith("https://")) {
                emitApkProgress("error", 0, 0, 0, "Invalid update link.");
                return;
            }
            isDownloadingApk = true;
            emitApkProgress("downloading", 0, 0, 0, "Connecting…");

            new Thread(() -> {
                HttpURLConnection conn = null;
                InputStream in = null;
                FileOutputStream out = null;
                try {
                    String currentUrl = apkUrl;
                    int redirects = 0;
                    while (redirects < 6) {
                        URL url = new URL(currentUrl);
                        conn = (HttpURLConnection) url.openConnection();
                        conn.setInstanceFollowRedirects(true);
                        conn.setConnectTimeout(15000);
                        conn.setReadTimeout(30000);
                        conn.setRequestProperty("User-Agent", "RuneAndroidUpdater/1.2");
                        int code = conn.getResponseCode();
                        if (code == HttpURLConnection.HTTP_MOVED_PERM ||
                            code == HttpURLConnection.HTTP_MOVED_TEMP ||
                            code == HttpURLConnection.HTTP_SEE_OTHER ||
                            code == 307 || code == 308) {
                            String next = conn.getHeaderField("Location");
                            conn.disconnect();
                            if (next == null || next.isEmpty()) break;
                            currentUrl = next;
                            redirects++;
                            continue;
                        }
                        if (code < 200 || code >= 300) {
                            throw new Exception("Download failed (HTTP " + code + ")");
                        }
                        break;
                    }

                    if (conn == null) throw new Exception("Could not connect to update server.");
                    long totalBytes = conn.getContentLengthLong();
                    File updatesDir = new File(getCacheDir(), "updates");
                    if (!updatesDir.exists()) updatesDir.mkdirs();
                    File apkFile = new File(updatesDir, "rune-update.apk");
                    if (apkFile.exists()) apkFile.delete();

                    in = new BufferedInputStream(conn.getInputStream());
                    out = new FileOutputStream(apkFile);

                    byte[] buffer = new byte[16 * 1024];
                    long downloaded = 0;
                    int lastPercent = -1;
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;
                        if (totalBytes > 0) {
                            int pct = (int) Math.min(100, (downloaded * 100L) / totalBytes);
                            if (pct != lastPercent) {
                                lastPercent = pct;
                                emitApkProgress("downloading", pct, downloaded, totalBytes, "Downloading update…");
                            }
                        } else if (downloaded % (256 * 1024) < buffer.length) {
                            emitApkProgress("downloading", -1, downloaded, -1, "Downloading update…");
                        }
                    }
                    out.flush();
                    out.close();
                    out = null;
                    in.close();
                    in = null;
                    conn.disconnect();
                    conn = null;

                    isDownloadingApk = false;
                    launchSystemInstaller(apkFile);
                } catch (Exception e) {
                    isDownloadingApk = false;
                    emitApkProgress("error", 0, 0, 0,
                        e.getMessage() != null ? e.getMessage() : "Download failed. Try again.");
                } finally {
                    try { if (out != null) out.close(); } catch (Exception ignored) {}
                    try { if (in != null) in.close(); } catch (Exception ignored) {}
                    if (conn != null) conn.disconnect();
                }
            }).start();
        }

        @JavascriptInterface
        public void installPendingApk() {
            File apkFile = new File(getCacheDir(), "updates/rune-update.apk");
            if (apkFile.exists()) {
                launchSystemInstaller(apkFile);
            } else {
                emitApkProgress("error", 0, 0, 0, "Update file not found. Tap Update now to download again.");
            }
        }

        @JavascriptInterface
        public void openAuthUrl(String url) {
            runOnUiThread(() -> {
                if (url == null || url.isEmpty()) return;
                Uri uri = Uri.parse(url);
                String scheme = uri.getScheme();
                if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) return;

                try {
                    CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                        .setShowTitle(true)
                        .build();
                    customTabsIntent.intent.addFlags(Intent.FLAG_ACTIVITY_NO_HISTORY);
                    customTabsIntent.launchUrl(MainActivity.this, uri);
                } catch (Exception ignored) {
                    try {
                        Intent browserIntent = new Intent(Intent.ACTION_VIEW, uri);
                        browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_HISTORY);
                        startActivity(browserIntent);
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "No browser app found to open link.", Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public String consumePendingAuthUrl() {
            String url = pendingAuthUrl;
            pendingAuthUrl = null;
            return url;
        }
    }
}
