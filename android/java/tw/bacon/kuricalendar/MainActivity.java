package tw.bacon.kuricalendar;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.ContentObserver;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.CalendarContract;
import android.provider.Settings;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import org.json.JSONException;
import org.json.JSONObject;

/** 畫面本體是 assets/web 裡的網頁，這裡負責開它，並把手機的日曆、提醒、小工具接給它。 */
public class MainActivity extends Activity {
    private static final String HOME = "https://kuri.invalid/";
    private static final int CAL = 1, NOTE = 2;
    private final Handler hand = new Handler(Looper.getMainLooper());
    private final Runnable tell = () -> js("window.kuriChanged&&kuriChanged()");
    private WebView web;
    private ContentObserver eye;
    private boolean ready, seen;
    private String first;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        boolean lab = getResources().getBoolean(R.bool.lab);
        if (lab) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.sky));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "KuriCal");
        web.setWebViewClient(new WebViewClient() {
            /** 只有待辦會連出去，而且只能到 Google 的 Apps Script。 */
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { String h = r.getUrl().getHost(); return "https".equals(r.getUrl().getScheme()) && ("script.google.com".equals(h) || "script.googleusercontent.com".equals(h)) ? null : asset(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { Uri u = r.getUrl(); if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) go(new Intent(Intent.ACTION_VIEW, u)); return true; }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
        });
        web.getSettings().setSupportMultipleWindows(false);
        setContentView(web);
        if (b == null) first = getIntent().getStringExtra("go");
        web.loadUrl(HOME + "index.html");
        look();
    }

    /** 日曆一有變動（Google 同步進來、別的 App 改了），畫面就跟著換。 */
    private void look() {
        if (eye != null || !Cal.may(this)) return;
        eye = new ContentObserver(hand) { @Override public void onChange(boolean self) { hand.removeCallbacks(tell); hand.postDelayed(tell, 900); } };
        getContentResolver().registerContentObserver(CalendarContract.CONTENT_URI, true, eye);
    }
    private void later() { new Thread(() -> Bell.refresh(getApplicationContext())).start(); }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); String g = i.getStringExtra("go"); if (g == null) return; if (ready) start(g); else first = g; }
    private void start(String g) { try { js("kuriGo(" + new JSONObject(g) + ")"); } catch (JSONException ignored) { } }

    private WebResourceResponse asset(Uri u) {
        String p = u.getPath() == null ? "" : u.getPath().substring(1);
        String type = p.endsWith(".html") ? "text/html" : p.endsWith(".png") ? "image/png" : p.endsWith(".css") ? "text/css" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
        try { if ("kuri.invalid".equals(u.getHost()) && !p.contains("..")) return new WebResourceResponse(type, p.endsWith(".woff2") || p.endsWith(".png") ? null : "utf-8", getAssets().open("web/" + p)); } catch (IOException ignored) { }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    private void js(String code) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); }); }
    @Override protected void onResume() { super.onResume(); web.onResume(); look(); if (seen) js("window.kuriChanged&&kuriChanged()"); seen = true; }
    @Override protected void onPause() { web.onPause(); super.onPause(); later(); }
    @Override protected void onDestroy() { if (eye != null) getContentResolver().unregisterContentObserver(eye); WebView w = web; web = null; w.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { web.evaluateJavascript("window.kuriBack?kuriBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }

    private boolean notes() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) { if (code == CAL) { look(); js("kuriPerm(" + Cal.may(this) + ")"); later(); } if (code == NOTE) js("kuriNotify(" + notes() + ")"); }
    private void go(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException ignored) { } }

    private interface Job { Object go() throws Exception; }
    private static String safe(Job j) { try { return String.valueOf(j.go()); } catch (SecurityException e) { return "{\"err\":\"forbidden\"}"; } catch (Exception e) { android.util.Log.w("Kuri", e); return "{\"err\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}"; } }

    /** 網頁那邊叫得到的手機功能。 */
    private final class Bridge {
        @JavascriptInterface public boolean perm() { return Cal.may(MainActivity.this); }
        @JavascriptInterface public void askPerm() { runOnUiThread(() -> { if (Cal.may(MainActivity.this)) js("kuriPerm(true)"); else requestPermissions(new String[] {Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR}, CAL); }); }
        @JavascriptInterface public String calendars() { return safe(() -> Cal.calendars(MainActivity.this)); }
        @JavascriptInterface public String instances(double from, double to, String text) { return safe(() -> Cal.instances(MainActivity.this, (long) from, (long) to, text)); }
        @JavascriptInterface public String row(double id) { return safe(() -> Cal.row(MainActivity.this, (long) id)); }
        @JavascriptInterface public String exceptions(double id) { return safe(() -> Cal.exceptions(MainActivity.this, (long) id)); }
        @JavascriptInterface public String insert(String v, String m) { return safe(() -> Cal.insert(MainActivity.this, v, m)); }
        @JavascriptInterface public String update(double id, String v, String m) { return safe(() -> Cal.update(MainActivity.this, (long) id, v, m)); }
        @JavascriptInterface public String exception(double id, String v, String m) { return safe(() -> Cal.exception(MainActivity.this, (long) id, v, m)); }
        @JavascriptInterface public String remove(double id) { return safe(() -> Cal.remove(MainActivity.this, (long) id)); }
        @JavascriptInterface public String attend(double id, int s) { return safe(() -> Cal.attend(MainActivity.this, (long) id, s)); }
        @JavascriptInterface public void sync() { new Thread(() -> { if (Cal.may(MainActivity.this)) Cal.sync(MainActivity.this); }).start(); }
        @JavascriptInterface public void prefs(String t) { if (t.equals(Plan.box(MainActivity.this).getString("set", ""))) return; Plan.box(MainActivity.this).edit().putString("set", t).commit(); later(); }
        @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; String g = first; first = null; if (g != null) start(g); }); }
        @JavascriptInterface public boolean notifyOn() { return notes(); }
        @JavascriptInterface public void askNotify() { runOnUiThread(() -> { if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, NOTE); else js("kuriNotify(" + notes() + ")"); }); }
        @JavascriptInterface public void tryBell() { Bell.show(MainActivity.this, "try", "教學研究會", "10 分鐘後・這是試看的提醒", "{}"); }
        @JavascriptInterface public boolean pin(String k) { AppWidgetManager m = getSystemService(AppWidgetManager.class); return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(MainActivity.this, Widgets.kind(k)), null, null); }
        @JavascriptInterface public void openSettings() { runOnUiThread(() -> go(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)))); }
        @JavascriptInterface public void bars(String top, String bottom, boolean light) {
            runOnUiThread(() -> {
                try { getWindow().setStatusBarColor(Color.parseColor(top)); getWindow().setNavigationBarColor(Color.parseColor(bottom)); web.setBackgroundColor(Color.parseColor(top)); } catch (IllegalArgumentException e) { return; }
                getWindow().getDecorView().setSystemUiVisibility(light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            });
        }
    }
}
