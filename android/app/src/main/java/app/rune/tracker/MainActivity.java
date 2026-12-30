package app.rune.tracker;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String LIVE_APP_ORIGIN = "https://rune-expense-tracker.vercel.app/";
    private View rootContainer;
    private boolean currentIsDark = false;
    private String pendingAuthUrl = null;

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

                // Some Android OEMs (e.g., OxygenOS/ColorOS) already resize the root view for adjustResize.
                // Subtract any height already consumed by the OS so we never double-pad the keyboard height.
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

        // Expose lightweight native bridge for system bar theming, version reporting, and external OAuth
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

        // Clear intent data so config changes never replay a single-use PKCE code
        intent.setData(null);
        pendingAuthUrl = rawUrl;

        if (getBridge() == null || getBridge().getWebView() == null) {
            return;
        }

        final WebView webView = getBridge().getWebView();
        webView.post(() -> {
            String currentUrl = webView.getUrl();
            String quotedUrl = JSONObject.quote(rawUrl);

            // If the live app is already loaded, deliver the callback directly so PKCE code_verifier
            // in localStorage is preserved without triggering a broken localhost redirect or full reload.
            if (currentUrl != null && currentUrl.startsWith("https://rune-expense-tracker.vercel.app")) {
                String js = "window.__runePendingAuthUrl = " + quotedUrl + ";"
                    + "window.dispatchEvent(new CustomEvent('rune:oauth-callback', { detail: " + quotedUrl + " }));";
                webView.evaluateJavascript(js, null);
                return;
            }

            // Cold start fallback: route onto the live app origin with query/fragment intact.
            // Clear pendingAuthUrl so React's consumePendingAuthUrl() doesn't double-exchange the single-use code.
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
        public void openAuthUrl(String url) {
            runOnUiThread(() -> {
                if (url == null || url.isEmpty()) return;
                Uri uri = Uri.parse(url);
                String scheme = uri.getScheme();
                if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) return;

                // Use Chrome Custom Tabs so Google OAuth runs in a real browser (avoids 403 disallowed_useragent)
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
