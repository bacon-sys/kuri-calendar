package tw.bacon.kuricalendar;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/** 鬧鐘、開機、通知按鈕、小工具翻頁。 */
public class Bell extends BroadcastReceiver {
    static final String RING = "tw.bacon.kuricalendar.RING", LOOK = "tw.bacon.kuricalendar.LOOK", LATER = "tw.bacon.kuricalendar.LATER", AGAIN = "tw.bacon.kuricalendar.AGAIN", PAGE = "tw.bacon.kuricalendar.PAGE";

    @Override public void onReceive(Context c, Intent i) {
        String a = String.valueOf(i.getAction());
        if (PAGE.equals(a)) { Widgets.page(c, i.getIntExtra("id", 0), i.getIntExtra("n", 0)); return; }
        PendingResult p = goAsync();
        new Thread(() -> {
            try {
                if (LATER.equals(a)) {
                    note(c).cancel(i.getStringExtra("key"), 1);
                    set(c, System.currentTimeMillis() + 10 * 60000L, PendingIntent.getBroadcast(c, 5, new Intent(AGAIN).setClass(c, Bell.class).setData(i.getData()).putExtras(i), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
                } else if (AGAIN.equals(a)) show(c, i.getStringExtra("key"), i.getStringExtra("title"), i.getStringExtra("text"), i.getStringExtra("go"));
                refresh(c);
            } finally { p.finish(); }
        }).start();
    }

    private static final Object ONE = new Object();
    /** 行程、設定或時間變了：該響的響，排下一次，更新小工具。 */
    static void refresh(Context c) {
        synchronized (ONE) {
            long now = System.currentTimeMillis();
            Plan p = new Plan(c);
            LocalDate t = p.today(now);
            List<Plan.Item> l = p.list(t, t.plusDays(35));
            if (p.bell()) ring(c, p, l, now); else { Plan.box(c).edit().putLong("rung", now).commit(); alarm(c).cancel(tick(c, RING, 1)); }
            if (Widgets.any(c)) {
                long k = p.at(t.plusDays(1));
                for (LocalTime q : new LocalTime[] {LocalTime.of(6, 0), LocalTime.of(18, 30)}) { long m = t.atTime(q).atZone(p.z).toInstant().toEpochMilli(); if (m > now) k = Math.min(k, m); }
                for (Plan.Item i : l) { if (i.all) continue; if (i.begin > now) k = Math.min(k, i.begin); if (i.end > now) k = Math.min(k, i.end); }
                if (exact(c)) alarm(c).setExact(AlarmManager.RTC, k + 1000, tick(c, LOOK, 2)); else alarm(c).set(AlarmManager.RTC, k + 1000, tick(c, LOOK, 2));
                Widgets.all(c);
            }
            Watch.start(c);
        }
    }

    private static void ring(Context c, Plan p, List<Plan.Item> l, long now) {
        long last = Plan.box(c).getLong("rung", now), next = Long.MAX_VALUE;
        if (last > now) last = now - 60000; // 時鐘被往回調過
        for (Plan.Item i : l) {
            boolean hit = false;
            for (int m : i.bells) { long at = i.begin - m * 60000L; if (at > now) next = Math.min(next, at); else if (at > last && now < (i.all ? i.end : i.begin + 5 * 60000L)) hit = true; }
            if (hit) show(c, i.key, i.title, p.when(i, now) + (i.place.isEmpty() ? "" : "・" + i.place), go(i.first, i.key));
        }
        Plan.box(c).edit().putLong("rung", now).commit();
        if (next < Long.MAX_VALUE) set(c, next, tick(c, RING, 1)); else alarm(c).cancel(tick(c, RING, 1));
    }

    static String go(LocalDate d, String key) { try { return new JSONObject().put("d", d.toString()).put("k", key).toString(); } catch (JSONException e) { return "{}"; } }
    private static AlarmManager alarm(Context c) { return c.getSystemService(AlarmManager.class); }
    private static boolean exact(Context c) { return Build.VERSION.SDK_INT < 31 || alarm(c).canScheduleExactAlarms(); }
    private static void set(Context c, long t, PendingIntent p) { if (exact(c)) alarm(c).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p); else alarm(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p); }
    private static PendingIntent tick(Context c, String a, int code) { return PendingIntent.getBroadcast(c, code, new Intent(a).setClass(c, Bell.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private static NotificationManager note(Context c) { return c.getSystemService(NotificationManager.class); }
    /** 打開 App 並翻到那一天；go 是給 kuriGo 的內容。 */
    static PendingIntent open(Context c, String go) { return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).setData(new Uri.Builder().scheme("kuri").authority("go").appendPath(go).build()).putExtra("go", go).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    static void show(Context c, String key, String title, String text, String go) {
        NotificationChannel h = new NotificationChannel("remind", "行程提醒", NotificationManager.IMPORTANCE_HIGH);
        h.setDescription("照每個行程設定的時間，栗子叫你");
        h.enableVibration(true);
        note(c).createNotificationChannel(h);
        Intent later = new Intent(LATER).setClass(c, Bell.class).setData(new Uri.Builder().scheme("kuri").authority("later").appendPath(key).build()).putExtra("key", key).putExtra("title", title).putExtra("text", text).putExtra("go", go);
        note(c).notify(key, 1, new Notification.Builder(c, "remind").setSmallIcon(R.drawable.note).setColor(0xFFA85B24).setLargeIcon(BitmapFactory.decodeResource(c.getResources(), R.drawable.k_head)).setContentTitle(title).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setCategory(Notification.CATEGORY_EVENT).setAutoCancel(true).setContentIntent(open(c, go))
            .addAction(new Notification.Action.Builder(null, "10 分鐘後再叫", PendingIntent.getBroadcast(c, 4, later, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build()).build());
    }
}
