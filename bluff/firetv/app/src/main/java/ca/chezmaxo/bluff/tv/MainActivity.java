package ca.chezmaxo.bluff.tv;

import android.app.Activity;
import android.annotation.SuppressLint;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Button;
import android.widget.TextView;

/** Read-only live Bluff TV shell. Pairing and all game state remain on the website. */
public final class MainActivity extends Activity {
    private static final String HOST = "playvolt-bluff.pages.dev";
    private static final String TV_URL = "https://" + HOST + "/?tv=pair";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable retry = this::loadTV;
    private WebView web;
    private LinearLayout offline;
    private boolean foreground;

    private boolean allowed(Uri uri) {
        if (uri == null || !"https".equalsIgnoreCase(uri.getScheme()) ||
            !HOST.equalsIgnoreCase(uri.getHost()) || uri.getUserInfo() != null ||
            (uri.getPort() != -1 && uri.getPort() != 443)) return false;
        String path = uri.getPath();
        return "/tv".equals(path) || "/tv/".equals(path) ||
            ("/".equals(path) && "tv=pair".equals(uri.getEncodedQuery()));
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        immersive();
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(16,28,36));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(16,28,36));
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportZoom(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUserAgentString(settings.getUserAgentString() + " PlayVoltTV/Bluff");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !allowed(request.getUrl());
            }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !allowed(Uri.parse(url));
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showOffline();
            }
            @SuppressWarnings("deprecation")
            @Override public void onReceivedError(WebView view, int code, String description, String url) {
                if (Build.VERSION.SDK_INT < 23 && allowed(Uri.parse(url))) showOffline();
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 400) showOffline();
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!allowed(Uri.parse(url)) || offline.getVisibility() == View.VISIBLE) return;
                // The native shell is already immersive. Make remote focus easy to see;
                // hide links to the player app and its browser-only fullscreen button.
                view.evaluateJavascript("(function(){var s=document.getElementById('bluff-native-tv-style');if(!s){s=document.createElement('style');s.id='bluff-native-tv-style';s.textContent='button:focus,summary:focus{outline:3px solid #79eaff!important;outline-offset:4px!important}.tv-controls>a,.tv-brand{pointer-events:none}.tv-controls>a{display:none}.tv-brand{visibility:visible}';document.head.appendChild(s)}var a=document.querySelector('.tv-brand');if(a)a.setAttribute('tabindex','-1');})()", null);
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        offline = new LinearLayout(this);
        offline.setOrientation(LinearLayout.VERTICAL);
        offline.setGravity(Gravity.CENTER);
        offline.setPadding(36,36,36,36);
        offline.setBackgroundColor(Color.rgb(16,28,36));
        TextView title = new TextView(this);
        title.setText("BLUFF TV");
        title.setTextColor(Color.WHITE);
        title.setTextSize(32);
        title.setGravity(Gravity.CENTER);
        offline.addView(title);
        TextView message = new TextView(this);
        message.setText("Check your internet connection.\nVérifiez votre connexion Internet.");
        message.setTextColor(Color.LTGRAY);
        message.setTextSize(18);
        message.setGravity(Gravity.CENTER);
        offline.addView(message);
        Button reconnect = new Button(this);
        reconnect.setText("Retry / Réessayer");
        reconnect.setOnClickListener(v -> loadTV());
        offline.addView(reconnect);
        offline.setVisibility(View.GONE);
        root.addView(offline, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        loadTV();
    }
    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
    private void showOffline() {
        if (web == null || offline == null) return;
        offline.setVisibility(View.VISIBLE);
        offline.getChildAt(2).requestFocus();
        handler.removeCallbacks(retry);
        if (foreground) handler.postDelayed(retry, 5000);
    }
    private void loadTV() {
        if (web == null) return;
        handler.removeCallbacks(retry);
        offline.setVisibility(View.GONE);
        web.loadUrl(TV_URL);
        web.requestFocus();
    }
    // The remote's left/right keys cycle through the interactive TV controls.
    // Up/down also scroll the public scoreboard. OK activates the focused element.
    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        int key = event.getKeyCode();
        if (web != null && offline.getVisibility() != View.VISIBLE &&
            (key == KeyEvent.KEYCODE_DPAD_LEFT || key == KeyEvent.KEYCODE_DPAD_RIGHT ||
             key == KeyEvent.KEYCODE_DPAD_UP || key == KeyEvent.KEYCODE_DPAD_DOWN ||
             key == KeyEvent.KEYCODE_DPAD_CENTER || key == KeyEvent.KEYCODE_ENTER ||
             key == KeyEvent.KEYCODE_NUMPAD_ENTER)) {
            if (event.getAction() == KeyEvent.ACTION_DOWN) {
                String action = (key == KeyEvent.KEYCODE_DPAD_LEFT) ? "-1" :
                    (key == KeyEvent.KEYCODE_DPAD_RIGHT) ? "1" :
                    (key == KeyEvent.KEYCODE_DPAD_UP) ? "-2" :
                    (key == KeyEvent.KEYCODE_DPAD_DOWN) ? "2" : "0";
                web.evaluateJavascript("(function(k){var a=Array.prototype.slice.call(document.querySelectorAll('button:not([disabled]),summary,[tabindex=\"0\"]')).filter(function(e){return e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'});var i=a.indexOf(document.activeElement);if(k===0){if(i>=0)a[i].click();else if(a.length)a[0].focus();return;}if(Math.abs(k)===2){var y=k>0?160:-160;var e=document.activeElement;while(e&&e!==document.body){if(e.scrollHeight>e.clientHeight+2){e.scrollTop+=y;return;}e=e.parentElement;}window.scrollBy(0,y);return;}if(a.length)a[i<0?(k>0?0:a.length-1):(i+k+a.length)%a.length].focus();})("+action+")", null);
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }
    @Override protected void onResume() {
        super.onResume();
        foreground = true;
        immersive();
        if (web != null) {
            web.onResume();
            if (offline.getVisibility() == View.VISIBLE) loadTV();
        }
    }
    @Override protected void onPause() {
        foreground = false;
        handler.removeCallbacks(retry);
        if (web != null) web.onPause();
        super.onPause();
    }
    @Override public void onBackPressed() { finish(); }
    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (web != null) { web.stopLoading(); web.destroy(); web = null; }
        super.onDestroy();
    }
}
