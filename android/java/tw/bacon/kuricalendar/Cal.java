package tw.bacon.kuricalendar;

import android.accounts.Account;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.pm.PackageManager;
import android.Manifest;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.CalendarContract;
import android.provider.CalendarContract.Attendees;
import android.provider.CalendarContract.Calendars;
import android.provider.CalendarContract.Events;
import android.provider.CalendarContract.Instances;
import android.provider.CalendarContract.Reminders;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** 手機日曆資料庫的基本動作。怎麼用、先後順序都在 web/phone.js。 */
final class Cal {
    private Cal() {}
    static boolean may(Context c) { return c.checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED && c.checkSelfPermission(Manifest.permission.WRITE_CALENDAR) == PackageManager.PERMISSION_GRANTED; }

    private static String join(Set<Long> l) { StringBuilder b = new StringBuilder(); for (long i : l) b.append(b.length() > 0 ? "," : "").append(i); return b.length() > 0 ? b.toString() : "-1"; }
    private static Object cell(Cursor q, int i) { return q.isNull(i) ? null : q.getString(i); }

    static JSONArray calendars(Context c) throws JSONException {
        JSONArray a = new JSONArray();
        try (Cursor q = c.getContentResolver().query(Calendars.CONTENT_URI, new String[] {Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.OWNER_ACCOUNT, Calendars.CALENDAR_ACCESS_LEVEL, Calendars.CALENDAR_COLOR, Calendars.VISIBLE, Calendars.IS_PRIMARY, Calendars.ACCOUNT_NAME, Calendars.ACCOUNT_TYPE}, Calendars.SYNC_EVENTS + "=1", null, Calendars._ID)) {
            while (q != null && q.moveToNext()) a.put(new JSONObject().put("id", q.getLong(0)).put("n", q.getString(1)).put("g", q.getString(2)).put("lv", q.getInt(3)).put("color", String.format("#%06x", q.getInt(4) & 0xFFFFFF)).put("vis", q.getInt(5)).put("prim", q.isNull(6) ? (String.valueOf(q.getString(2)).equals(q.getString(7)) ? 1 : 0) : q.getInt(6)).put("goo", "com.google".equals(q.getString(8)) ? 1 : 0)); // goo：會和 Google 同步的
        }
        return a;
    }

    /** 每件行程要提早幾分鐘提醒。 */
    static Map<Long, JSONArray> bells(Context c, Set<Long> ids) {
        Map<Long, JSONArray> m = new HashMap<>();
        if (ids.isEmpty()) return m;
        try (Cursor q = c.getContentResolver().query(Reminders.CONTENT_URI, new String[] {Reminders.EVENT_ID, Reminders.MINUTES, Reminders.METHOD}, Reminders.EVENT_ID + " IN (" + join(ids) + ") AND " + Reminders.METHOD + " IN (0,1)", null, Reminders.MINUTES)) {
            while (q != null && q.moveToNext()) m.computeIfAbsent(q.getLong(0), k -> new JSONArray()).put(Math.max(0, q.getInt(1)));
        }
        return m;
    }

    static JSONArray instances(Context c, long from, long to, String text) throws JSONException {
        JSONArray a = new JSONArray();
        Set<Long> ids = new HashSet<>(), meet = new HashSet<>();
        String[] f = {Instances.EVENT_ID, Instances.BEGIN, Instances.END, Instances.TITLE, Instances.EVENT_LOCATION, Instances.DESCRIPTION, Instances.ALL_DAY, Instances.EVENT_COLOR_KEY, Instances.CALENDAR_ID, Instances.RRULE, Instances.ORIGINAL_ID, Instances.ORIGINAL_INSTANCE_TIME, Instances.AVAILABILITY, Instances.ACCESS_LEVEL, Instances.HAS_ATTENDEE_DATA, Instances.SELF_ATTENDEE_STATUS};
        String like = "%" + text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%", sel = "(" + Instances.STATUS + " IS NULL OR " + Instances.STATUS + "!=2)";
        boolean find = !text.isEmpty();
        if (find) sel += " AND (" + Instances.TITLE + " LIKE ? ESCAPE '\\' OR " + Instances.EVENT_LOCATION + " LIKE ? ESCAPE '\\' OR " + Instances.DESCRIPTION + " LIKE ? ESCAPE '\\')";
        try (Cursor q = c.getContentResolver().query(Instances.CONTENT_URI.buildUpon().appendPath("" + from).appendPath("" + to).build(), f, sel, find ? new String[] {like, like, like} : null, Instances.BEGIN)) {
            while (q != null && q.moveToNext()) {
                long id = q.getLong(0);
                ids.add(id);
                if (q.getInt(14) != 0) meet.add(id);
                JSONObject o = new JSONObject().put("ev", id).put("b", q.getLong(1)).put("e", q.getLong(2)).put("t", cell(q, 3)).put("l", cell(q, 4)).put("d", cell(q, 5)).put("ad", q.getInt(6) != 0).put("ck", cell(q, 7)).put("c", q.getLong(8)).put("rr", cell(q, 9)).put("av", q.getInt(12)).put("al", q.getInt(13)).put("sa", q.getInt(15));
                if (!q.isNull(10)) o.put("oi", q.getLong(10)).put("ot", q.getLong(11));
                a.put(o);
            }
        }
        Map<Long, JSONArray> m = bells(c, ids), g = guests(c, meet);
        for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); long id = o.getLong("ev"); o.put("m", m.containsKey(id) ? m.get(id) : new JSONArray()); if (g.containsKey(id)) o.put("g", g.get(id)); }
        return a;
    }

    private static Map<Long, JSONArray> guests(Context c, Set<Long> ids) throws JSONException {
        Map<Long, JSONArray> m = new HashMap<>();
        if (ids.isEmpty()) return m;
        Set<String> mine = new HashSet<>();
        JSONArray k = calendars(c);
        for (int i = 0; i < k.length(); i++) mine.add(k.getJSONObject(i).optString("g").toLowerCase());
        String[] st = {"needsAction", "accepted", "declined", "needsAction", "tentative"};
        try (Cursor q = c.getContentResolver().query(Attendees.CONTENT_URI, new String[] {Attendees.EVENT_ID, Attendees.ATTENDEE_NAME, Attendees.ATTENDEE_EMAIL, Attendees.ATTENDEE_RELATIONSHIP, Attendees.ATTENDEE_STATUS}, Attendees.EVENT_ID + " IN (" + join(ids) + ")", null, null)) {
            while (q != null && q.moveToNext()) {
                String n = q.getString(1), e = String.valueOf(q.getString(2));
                m.computeIfAbsent(q.getLong(0), x -> new JSONArray()).put(new JSONObject().put("n", n == null || n.isEmpty() ? e : n).put("s", st[Math.max(0, Math.min(4, q.getInt(4)))]).put("me", mine.contains(e.toLowerCase()) ? 1 : 0).put("o", q.getInt(3) == Attendees.RELATIONSHIP_ORGANIZER ? 1 : 0));
            }
        }
        return m;
    }

    static JSONObject row(Context c, long id) throws JSONException {
        String[] f = {Events.CALENDAR_ID, Events.TITLE, Events.EVENT_LOCATION, Events.DESCRIPTION, Events.DTSTART, Events.DTEND, Events.DURATION, Events.ALL_DAY, Events.EVENT_TIMEZONE, Events.RRULE, Events.EXDATE, Events.EVENT_COLOR_KEY, Events.AVAILABILITY, Events.ACCESS_LEVEL, Events.ORIGINAL_ID, Events.ORIGINAL_INSTANCE_TIME, Events._SYNC_ID};
        try (Cursor q = c.getContentResolver().query(ContentUris.withAppendedId(Events.CONTENT_URI, id), f, Events.DELETED + "=0", null, null)) {
            if (q == null || !q.moveToFirst()) throw new IllegalStateException("Not Found");
            JSONObject o = new JSONObject().put("id", id).put("c", q.getLong(0)).put("t", cell(q, 1)).put("l", cell(q, 2)).put("d", cell(q, 3)).put("b", q.getLong(4)).put("du", cell(q, 6)).put("ad", q.getInt(7) != 0).put("tz", cell(q, 8)).put("rr", cell(q, 9)).put("ex", cell(q, 10)).put("ck", cell(q, 11)).put("av", q.getInt(12)).put("al", q.getInt(13)).put("sy", q.isNull(16) ? 0 : 1);
            if (!q.isNull(5) && q.getLong(5) > 0) o.put("e", q.getLong(5));
            if (!q.isNull(14)) o.put("oi", q.getLong(14)).put("ot", q.getLong(15));
            Set<Long> one = new HashSet<>();
            one.add(id);
            JSONArray m = bells(c, one).get(id), g = guests(c, one).get(id);
            return o.put("m", m == null ? new JSONArray() : m).put("guests", g == null ? 0 : g.length());
        }
    }

    /** 這個系列裡單獨改過、單獨刪掉的那幾次。 */
    static JSONArray exceptions(Context c, long id) throws JSONException {
        JSONArray a = new JSONArray();
        try (Cursor q = c.getContentResolver().query(Events.CONTENT_URI, new String[] {Events._ID, Events.ORIGINAL_INSTANCE_TIME, Events.STATUS}, Events.ORIGINAL_ID + "=? AND " + Events.DELETED + "=0", new String[] {"" + id}, null)) {
            while (q != null && q.moveToNext()) a.put(new JSONObject().put("id", q.getLong(0)).put("ot", q.getLong(1)).put("st", q.getInt(2)));
        }
        return a;
    }

    private static ContentValues values(String t) throws JSONException {
        ContentValues v = new ContentValues();
        JSONObject o = new JSONObject(t);
        for (Iterator<String> k = o.keys(); k.hasNext(); ) {
            String n = k.next();
            Object x = o.get(n);
            if (x == JSONObject.NULL) v.putNull(n); else if (x instanceof Number) v.put(n, ((Number) x).longValue()); else v.put(n, String.valueOf(x));
        }
        return v;
    }
    private interface Try<T> { T go(ContentValues v); }
    /** 有些日曆不支援單一行程的顏色，那就不帶顏色再做一次。 */
    private static <T> T colored(ContentValues v, Try<T> f) {
        try { return f.go(v); } catch (IllegalArgumentException x) { if (!v.containsKey(Events.EVENT_COLOR_KEY) || v.get(Events.EVENT_COLOR_KEY) == null) throw x; v.remove(Events.EVENT_COLOR_KEY); return f.go(v); }
    }

    private static void ring(ContentResolver r, long id, String m) throws JSONException {
        if (m == null || m.isEmpty()) return;
        JSONArray a = new JSONArray(m);
        r.delete(Reminders.CONTENT_URI, Reminders.EVENT_ID + "=? AND " + Reminders.METHOD + " IN (0,1)", new String[] {"" + id});
        for (int i = 0; i < a.length(); i++) { ContentValues v = new ContentValues(); v.put(Reminders.EVENT_ID, id); v.put(Reminders.MINUTES, a.getInt(i)); v.put(Reminders.METHOD, Reminders.METHOD_ALERT); r.insert(Reminders.CONTENT_URI, v); }
    }

    static JSONObject insert(Context c, String vals, String m) throws JSONException {
        ContentResolver r = c.getContentResolver();
        ContentValues v = values(vals);
        write(c, v.getAsLong(Events.CALENDAR_ID));
        v.put(Events.HAS_ALARM, new JSONArray(m).length() > 0 ? 1 : 0);
        Uri u = colored(v, x -> r.insert(Events.CONTENT_URI, x));
        if (u == null) throw new IllegalStateException("沒有存進去");
        long id = ContentUris.parseId(u);
        ring(r, id, m);
        return new JSONObject().put("id", id);
    }

    static JSONObject update(Context c, long id, String vals, String m) throws JSONException {
        ContentResolver r = c.getContentResolver();
        ContentValues v = values(vals);
        JSONObject w = row(c, id);
        write(c, w.getLong("c"));
        // 系統只有在同時拿到開始時間和重複規則時，才會重新算出每一次
        for (String k : new String[] {Events.RRULE, Events.EXDATE, Events.DTSTART, Events.DURATION}) if (v.containsKey(k)) { if (!v.containsKey(Events.DTSTART)) v.put(Events.DTSTART, w.getLong("b")); if (!v.containsKey(Events.RRULE) && !w.isNull("rr")) v.put(Events.RRULE, w.getString("rr")); break; }
        if (!m.isEmpty()) v.put(Events.HAS_ALARM, new JSONArray(m).length() > 0 ? 1 : 0);
        if (v.size() > 0 && colored(v, x -> r.update(ContentUris.withAppendedId(Events.CONTENT_URI, id), x, null, null)) == 0) throw new IllegalStateException("Not Found");
        if (v.containsKey(Events.STATUS) && w.has("oi")) { // 其中一次刪掉又復原：請整個系列重算
            JSONObject b = row(c, w.getLong("oi"));
            ContentValues n = new ContentValues();
            n.put(Events.DTSTART, b.getLong("b"));
            n.put(Events.RRULE, b.getString("rr"));
            r.update(ContentUris.withAppendedId(Events.CONTENT_URI, w.getLong("oi")), n, null, null);
        }
        ring(r, id, m);
        return new JSONObject();
    }

    static JSONObject exception(Context c, long id, String vals, String m) throws JSONException {
        ContentResolver r = c.getContentResolver();
        write(c, row(c, id).getLong("c"));
        Uri u = colored(values(vals), x -> r.insert(ContentUris.withAppendedId(Events.CONTENT_EXCEPTION_URI, id), x));
        if (u == null) throw new IllegalStateException("沒有存進去");
        long n = ContentUris.parseId(u);
        ring(r, n, m);
        return new JSONObject().put("id", n);
    }

    static JSONObject remove(Context c, long id) throws JSONException {
        write(c, row(c, id).getLong("c"));
        c.getContentResolver().delete(ContentUris.withAppendedId(Events.CONTENT_URI, id), null, null);
        return new JSONObject();
    }

    static JSONObject attend(Context c, long id, int status) throws JSONException {
        Set<Long> one = new HashSet<>();
        one.add(id);
        Set<String> mine = new HashSet<>();
        JSONArray k = calendars(c);
        for (int i = 0; i < k.length(); i++) mine.add(k.getJSONObject(i).optString("g").toLowerCase());
        List<Long> hit = new ArrayList<>();
        try (Cursor q = c.getContentResolver().query(Attendees.CONTENT_URI, new String[] {Attendees._ID, Attendees.ATTENDEE_EMAIL}, Attendees.EVENT_ID + "=" + id, null, null)) { while (q != null && q.moveToNext()) if (mine.contains(String.valueOf(q.getString(1)).toLowerCase())) hit.add(q.getLong(0)); }
        if (hit.isEmpty()) throw new IllegalStateException("這個行程沒有邀請你");
        ContentValues v = new ContentValues();
        v.put(Attendees.ATTENDEE_STATUS, status);
        for (long a : hit) c.getContentResolver().update(ContentUris.withAppendedId(Attendees.CONTENT_URI, a), v, null, null);
        return new JSONObject();
    }

    /** 唯讀的日曆，系統有時會默默接受又不同步，所以自己先擋。 */
    private static void write(Context c, Long cal) {
        try (Cursor q = c.getContentResolver().query(ContentUris.withAppendedId(Calendars.CONTENT_URI, cal == null ? -1 : cal), new String[] {Calendars.CALENDAR_ACCESS_LEVEL}, null, null, null)) { if (q == null || !q.moveToFirst() || q.getInt(0) < Calendars.CAL_ACCESS_CONTRIBUTOR) throw new SecurityException("forbidden"); }
    }

    /** 請手機現在就和 Google 同步。 */
    static void sync(Context c) {
        Set<String> did = new HashSet<>();
        try (Cursor q = c.getContentResolver().query(Calendars.CONTENT_URI, new String[] {Calendars.ACCOUNT_NAME, Calendars.ACCOUNT_TYPE}, null, null, null)) {
            while (q != null && q.moveToNext()) {
                if (CalendarContract.ACCOUNT_TYPE_LOCAL.equals(q.getString(1)) || !did.add(q.getString(0) + "|" + q.getString(1))) continue;
                Bundle b = new Bundle();
                b.putBoolean(ContentResolver.SYNC_EXTRAS_MANUAL, true);
                b.putBoolean(ContentResolver.SYNC_EXTRAS_EXPEDITED, true);
                ContentResolver.requestSync(new Account(q.getString(0), q.getString(1)), CalendarContract.AUTHORITY, b);
            }
        } catch (RuntimeException ignored) { }
    }
}
