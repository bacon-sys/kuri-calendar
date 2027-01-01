package tw.bacon.kuricalendar;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** 小工具和提醒共用：畫面那邊交代的設定，以及整理好的行程。 */
final class Plan {
    static final class Item {
        String key, title, place; long begin, end; boolean all; LocalDate first, last; int day, night; int[] bells;
        int color(boolean n) { return n ? night : day; }
    }
    final JSONObject set; final ZoneId z = ZoneId.systemDefault(); final Context c;
    Plan(Context c) { this.c = c; JSONObject s; try { s = new JSONObject(box(c).getString("set", "{}")); } catch (JSONException e) { s = new JSONObject(); } set = s; }

    static SharedPreferences box(Context c) { return c.getSharedPreferences("kuri", Context.MODE_PRIVATE); }
    boolean bell() { return set.optBoolean("bell"); }
    boolean clear() { return set.optBoolean("clear"); }
    int firstDay() { return set.optInt("first", 0); }
    /** 和畫面一樣：傍晚六點半到早上六點是夜燈。 */
    boolean night(long now) { String t = set.optString("theme", "auto"); if (!"auto".equals(t)) return "night".equals(t); LocalTime q = Instant.ofEpochMilli(now).atZone(z).toLocalTime(); return !q.isBefore(LocalTime.of(18, 30)) || q.isBefore(LocalTime.of(6, 0)); }
    LocalDate today(long now) { return Instant.ofEpochMilli(now).atZone(z).toLocalDate(); }
    long at(LocalDate d) { return d.atStartOfDay(z).toInstant().toEpochMilli(); }
    LocalDate week(LocalDate d) { return d.minusDays((d.getDayOfWeek().getValue() - firstDay() + 7) % 7); }

    private int ink(JSONArray a, int i, int or) { try { return Color.parseColor(a.getString(i)); } catch (JSONException | RuntimeException e) { return or; } }

    /** from 到 to（不含）之間的行程，依開始時間；整天的排前面。關掉的日曆和不參加的不算。 */
    List<Item> list(LocalDate from, LocalDate to) {
        List<Item> l = new ArrayList<>();
        if (!Cal.may(c)) return l;
        try {
            Set<String> off = new HashSet<>();
            JSONArray o = set.optJSONArray("off");
            for (int i = 0; o != null && i < o.length(); i++) off.add(o.getString(i));
            JSONObject inks = set.optJSONObject("ink"), own = set.optJSONObject("own");
            JSONArray a = Cal.instances(c, at(from.minusDays(1)), at(to.plusDays(1)), "");
            for (int i = 0; i < a.length(); i++) {
                JSONObject q = a.getJSONObject(i);
                String cal = q.getString("c");
                if (off.contains(cal) || q.optInt("sa") == 2) continue;
                Item t = new Item();
                t.all = q.getBoolean("ad"); t.begin = q.getLong("b"); t.end = Math.max(q.getLong("e"), t.begin); t.title = q.isNull("t") || q.optString("t").isEmpty() ? "沒有標題" : q.getString("t"); t.place = q.isNull("l") ? "" : q.optString("l");
                t.key = cal + "|" + (q.has("oi") || q.isNull("rr") ? q.getString("ev") : q.getString("ev") + "@" + t.begin);
                if (t.all) { t.first = Instant.ofEpochMilli(t.begin).atZone(ZoneOffset.UTC).toLocalDate(); t.last = Instant.ofEpochMilli(Math.max(t.begin, t.end - 1)).atZone(ZoneOffset.UTC).toLocalDate(); t.begin = at(t.first); t.end = at(t.last.plusDays(1)); }
                else { t.first = today(t.begin); t.last = today(Math.max(t.begin, t.end - 1)); }
                if (!t.first.isBefore(to) || t.last.isBefore(from)) continue;
                JSONArray p = own != null && !q.isNull("ck") ? own.optJSONArray(q.optString("ck")) : null;
                if (p == null && inks != null) p = inks.optJSONArray(cal);
                if (p == null) p = new JSONArray();
                t.day = ink(p, 0, 0xFF765330); t.night = ink(p, 1, 0xFFD3C3A8);
                JSONArray m = q.getJSONArray("m"); t.bells = new int[m.length()];
                for (int k = 0; k < t.bells.length; k++) t.bells[k] = m.getInt(k);
                l.add(t);
            }
        } catch (JSONException | RuntimeException e) { android.util.Log.e("Kuri", "list", e); }
        l.sort((x, y) -> x.all != y.all ? x.all ? -1 : 1 : x.begin != y.begin ? Long.compare(x.begin, y.begin) : Long.compare(y.end, x.end));
        return l;
    }
    static List<Item> on(List<Item> l, LocalDate d) { List<Item> o = new ArrayList<>(); for (Item i : l) if (!i.first.isAfter(d) && !i.last.isBefore(d) && (i.all || i.first.equals(d) || i.end - i.begin >= 86400000L)) o.add(i); return o; }
    String clock(long t) { LocalTime q = Instant.ofEpochMilli(t).atZone(z).toLocalTime(); return q.getHour() + ":" + (q.getMinute() < 10 ? "0" : "") + q.getMinute(); }
    static String md(LocalDate d) { return d.getMonthValue() + "/" + d.getDayOfMonth(); }
    static String wd(LocalDate d) { return "日一二三四五六".substring(d.getDayOfWeek().getValue() % 7, d.getDayOfWeek().getValue() % 7 + 1); }
    String when(Item i, long now) {
        long g = java.time.temporal.ChronoUnit.DAYS.between(today(now), i.first), m = Math.round((i.begin - now) / 60000.0);
        String d = g <= 0 ? "今天" : g == 1 ? "明天" : g == 2 ? "後天" : md(i.first) + "（" + wd(i.first) + "）";
        return i.all ? d : m <= 0 ? "現在開始" : m < 60 ? m + " 分鐘後" : d + " " + clock(i.begin);
    }
}
