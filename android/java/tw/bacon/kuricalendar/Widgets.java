package tw.bacon.kuricalendar;

import android.appwidget.AppWidgetManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 三種小工具：一週手帳、月曆、接下來。 */
final class Widgets {
    private Widgets() {}
    private static final Class<?>[] KINDS = {WidgetBook.class, WidgetMonth.class, WidgetNext.class};
    private static final int[] D = {R.id.d0, R.id.d1, R.id.d2, R.id.d3, R.id.d4, R.id.d5, R.id.d6, R.id.d7, R.id.d8, R.id.d9, R.id.d10, R.id.d11, R.id.d12, R.id.d13, R.id.d14, R.id.d15, R.id.d16, R.id.d17, R.id.d18, R.id.d19, R.id.d20, R.id.d21, R.id.d22, R.id.d23, R.id.d24, R.id.d25, R.id.d26, R.id.d27, R.id.d28, R.id.d29, R.id.d30, R.id.d31, R.id.d32, R.id.d33, R.id.d34, R.id.d35, R.id.d36, R.id.d37, R.id.d38, R.id.d39, R.id.d40, R.id.d41}, ROW = {R.id.row0, R.id.row1, R.id.row2, R.id.row3, R.id.row4, R.id.row5};
    static Class<?> kind(String k) { return "month".equals(k) ? WidgetMonth.class : "next".equals(k) ? WidgetNext.class : WidgetBook.class; }
    private static int[] ids(Context c, Class<?> k) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, k)); }
    static boolean any(Context c) { for (Class<?> k : KINDS) if (ids(c, k).length > 0) return true; return false; }
    static void all(Context c) { for (Class<?> k : KINDS) for (int id : ids(c, k)) one(c, id, k); }

    /** 翻頁只記在今天，過了午夜就回到這一頁。 */
    private static int off(Context c, int id) { String[] q = Plan.box(c).getString("page" + id, "").split("_"); return q.length == 2 && q[0].equals(LocalDate.now().toString()) ? Integer.parseInt(q[1]) : 0; }
    static void page(Context c, int id, int n) {
        Plan.box(c).edit().putString("page" + id, LocalDate.now() + "_" + (n == 0 ? 0 : off(c, id) + n)).commit();
        for (Class<?> k : KINDS) for (int i : ids(c, k)) if (i == id) one(c, id, k);
    }

    static void one(Context c, int id, Class<?> k) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        Bundle b = m.getAppWidgetOptions(id);
        Plan p = new Plan(c);
        int off = off(c, id);
        try {
            List<SizeF> l = Build.VERSION.SDK_INT >= 31 ? b.<SizeF>getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES) : null;
            if (l != null && !l.isEmpty()) {
                Map<SizeF, RemoteViews> v = new LinkedHashMap<>();
                for (SizeF z : new ArrayList<>(l).subList(0, Math.min(2, l.size()))) v.put(z, make(c, p, id, k, off, z.getWidth(), z.getHeight()));
                m.updateAppWidget(id, v.size() == 1 ? v.values().iterator().next() : new RemoteViews(v));
            } else m.updateAppWidget(id, make(c, p, id, k, off, b.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 340), b.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, k == WidgetNext.class ? 160 : 380)));
        } catch (RuntimeException e) { android.util.Log.e("Kuri", "widget", e); }
    }

    private static PendingIntent turn(Context c, int id, int n) { return PendingIntent.getBroadcast(c, 0, new Intent(Bell.PAGE).setClass(c, Bell.class).setData(new Uri.Builder().scheme("kuri").authority("page").appendPath(id + "_" + n).build()).putExtra("id", id).putExtra("n", n), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private static String day(LocalDate d) { return "{\"d\":\"" + d + "\"}"; }

    private static RemoteViews make(Context c, Plan p, int id, Class<?> k, int off, float w, float h) {
        long now = System.currentTimeMillis();
        LocalDate t = p.today(now);
        Draw g = new Draw(c, p, now, Math.max(180, w), Math.max(90, h));
        boolean month = k == WidgetMonth.class;
        RemoteViews v = new RemoteViews(c.getPackageName(), month ? R.layout.w_month : k == WidgetNext.class ? R.layout.w_next : R.layout.w_book);
        v.setOnClickPendingIntent(R.id.add, Bell.open(c, "{\"add\":1,\"d\":\"" + t + "\"}"));
        if (k == WidgetNext.class) { v.setImageViewBitmap(R.id.img, g.next()); v.setOnClickPendingIntent(R.id.home, Bell.open(c, day(t))); return v; }
        v.setOnClickPendingIntent(R.id.home, off != 0 ? turn(c, id, 0) : Bell.open(c, "{}"));
        v.setOnClickPendingIntent(R.id.prev, turn(c, id, -1));
        v.setOnClickPendingIntent(R.id.next, turn(c, id, 1));
        LocalDate first = month ? p.week(t.withDayOfMonth(1).plusMonths(off)) : p.week(t).plusDays(7L * off);
        int n = 7;
        if (month) { LocalDate z = t.withDayOfMonth(1).plusMonths(off + 1); n = (int) Math.ceil((z.toEpochDay() - first.toEpochDay()) / 7.0) * 7; for (int i = 0; i < 6; i++) v.setViewVisibility(ROW[i], i * 7 < n ? View.VISIBLE : View.GONE); }
        v.setImageViewBitmap(R.id.img, month ? g.month(t.withDayOfMonth(1).plusMonths(off), first, n) : g.book(first));
        for (int i = 0; i < n; i++) { v.setOnClickPendingIntent(D[i], Bell.open(c, day(first.plusDays(i)))); v.setContentDescription(D[i], g.read(first.plusDays(i))); }
        if (!month) v.setOnClickPendingIntent(R.id.d7, Bell.open(c, "{}"));
        return v;
    }
}
