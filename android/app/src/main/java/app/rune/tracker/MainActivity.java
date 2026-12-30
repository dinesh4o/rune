package app.rune.tracker;

import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private View rootContainer;
    private boolean currentIsDark = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Ensure content never renders behind the status bar, camera cutout/notch, or navigation bar
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        rootContainer = findViewById(android.R.id.content);

        if (rootContainer != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootContainer, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootContainer);
        }

        // Default to light theme system bars (dark icons on warm light #F7F7F5)
        applySystemBarTheme(false);

        // Expose lightweight native bridge so the web app can sync status/nav bar colors with theme toggle
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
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
        if (intent == null || getBridge() == null || getBridge().getWebView() == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if ("app.rune.tracker".equals(data.getScheme()) && "auth".equals(data.getHost())) {
            String query = data.getEncodedQuery();
            String fragment = data.getEncodedFragment();
            StringBuilder target = new StringBuilder("https://localhost/");
            if (query != null && !query.isEmpty()) {
                target.append("?").append(query);
            }
            if (fragment != null && !fragment.isEmpty()) {
                target.append("#").append(fragment);
            }
            String url = target.toString();
            getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(url));
        }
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
    }
}
