package tw.bacon.kuricalendar;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import java.time.LocalDate;
import java.util.List;

/** 把小工具畫成一張圖，字型和 App 裡一樣。位置要和 layouts.py 的按鈕區對得上。單位都是 dp。 */
final class Draw {
    private static Typeface font;
    private final Context c; private final Plan p; private final long now; private final float w, h; private final Bitmap bit; private final Canvas g; private final Paint t = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG), f = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final boolean night; private final int ink, soft, line, main, on, paper, we, chip, red; private final LocalDate today; private List<Plan.Item> list;

    Draw(Context c, Plan p, long now, float w, float h) {
        this.c = c; this.p = p; this.now = now; this.w = w; this.h = h; today = p.today(now); night = p.night(now);
        ink = night ? 0xFFFBEBD2 : 0xFF432A12; soft = night ? 0xFFD3C3A8 : 0xFF765330; line = night ? 0xFF4F5878 : 0xFFE6D1A9; main = night ? 0xFFE9A25C : 0xFFA85B24; on = night ? 0xFF38200A : 0xFFFFFFFF; paper = night ? 0xFF333A54 : 0xFFFFF8EA; we = night ? 0xFF2E3550 : 0xFFFBF0DB; chip = night ? 0xFF414967 : 0xFFF7E9CC; red = night ? 0xFFFFAA9C : 0xFFA8322A;
        float k = Math.min(2.75f, c.getResources().getDisplayMetrics().density); while (w * h * k * k > 1500000) k *= .95f;
        bit = Bitmap.createBitmap(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), Bitmap.Config.ARGB_8888); g = new Canvas(bit); g.scale(k, k);
        if (font == null) try { font = Typeface.createFromAsset(c.getAssets(), "huninn.ttf"); } catch (RuntimeException e) { font = Typeface.DEFAULT; }
        t.setTypeface(font);
        if (!p.clear()) { f.setShader(new LinearGradient(0, 0, 0, h, night ? 0xFF262B40 : 0xFFF6E7C8, night ? 0xFF2F3654 : 0xFFEFD9AE, Shader.TileMode.CLAMP)); g.drawRoundRect(0, 0, w, h, 24, 24, f); f.setShader(null); }
    }

    /** 已經結束的行程畫淡一點，和 App 裡一樣。 */
    private float fade = 1;
    private int dim(int c) { return (c & 0xFFFFFF) | Math.round((c >>> 24) * fade) << 24; }
    private void past(Plan.Item i) { fade = i.end <= now ? night ? .62f : .5f : 1; }
    private void box(float x, float y, float a, float b, float r, int color) { f.setStyle(Paint.Style.FILL); f.setColor(dim(color)); g.drawRoundRect(x, y, x + a, y + b, r, r, f); }
    private void ring(float x, float y, float a, float b, float r) { f.setStyle(Paint.Style.STROKE); f.setStrokeWidth(2); f.setColor(main); g.drawRoundRect(x + 1, y + 1, x + a - 1, y + b - 1, r, r, f); f.setStyle(Paint.Style.FILL); }
    /** 只露出放得下的前幾個字，不換行、不加點點。y 是字的垂直中心。回傳寫了多寬。 */
    private float text(String s, float x, float y, float size, int color, float room) {
        t.setTextSize(size); t.setColor(dim(color)); t.setTextAlign(Paint.Align.LEFT);
        int n = t.breakText(s, true, Math.max(0, room), null);
        if (n > 0 && n < s.length() && Character.isHighSurrogate(s.charAt(n - 1))) n--;
        Paint.FontMetrics m = t.getFontMetrics();
        g.drawText(s, 0, n, x, y - (m.ascent + m.descent) / 2, t);
        return t.measureText(s, 0, n);
    }
    private float wide(String s, float size) { t.setTextSize(size); return t.measureText(s); }
    private void mid(String s, float x, float y, float size, int color) { text(s, x - wide(s, size) / 2, y, size, color, 999); }
    private int tint(int k) { float a = night ? .22f : .16f; int o = paper, r = 0; for (int s = 0; s <= 16; s += 8) r |= Math.round(((k >> s) & 255) * a + ((o >> s) & 255) * (1 - a)) << s; return 0xFF000000 | r; }
    private void arrow(float x, float y, int d) { f.setStyle(Paint.Style.STROKE); f.setStrokeWidth(2.3f); f.setStrokeCap(Paint.Cap.ROUND); f.setStrokeJoin(Paint.Join.ROUND); f.setColor(main); android.graphics.Path q = new android.graphics.Path(); q.moveTo(x - 3.5f * d, y - 7); q.lineTo(x + 3.5f * d, y); q.lineTo(x - 3.5f * d, y + 7); g.drawPath(q, f); f.setStyle(Paint.Style.FILL); }
    private void plus(float x, float y, float r) { f.setColor(main); g.drawCircle(x, y, r, f); f.setColor(on); f.setStrokeWidth(2.5f); f.setStrokeCap(Paint.Cap.ROUND); g.drawLine(x - r * .42f, y, x + r * .42f, y, f); g.drawLine(x, y - r * .42f, x, y + r * .42f, f); }
    private void head(String s, String more) {
        if (p.clear()) box(8, 8, Math.min(w - 16, wide(s, 19) + (more.isEmpty() ? 0 : wide(more, 13) + 8) + 24), 34, 15, paper);
        float x = 20 + text(s, 20, 26, 19, ink, w - 170); if (!more.isEmpty()) text(more, x + 8, 27, 13, soft, w - x - 160);
        float r = w - 8; if (p.clear()) box(r - 138, 8, 138, 34, 17, paper); plus(r - 24, 26, 15); arrow(r - 70, 26, 1); arrow(r - 114, 26, -1);
    }
    private void kuri(float x, float bottom, float a, float b) { Bitmap k = BitmapFactory.decodeResource(c.getResources(), R.drawable.k_sit); float q = Math.min(a / k.getWidth(), b / k.getHeight()), kw = k.getWidth() * q, kh = k.getHeight() * q; f.setColor(0xFFFFFFFF); g.drawBitmap(k, null, new RectF(x, bottom - kh, x + kw, bottom), f); k.recycle(); }

    String read(LocalDate d) { List<Plan.Item> l = Plan.on(list, d); StringBuilder b = new StringBuilder(Plan.md(d) + " 星期" + Plan.wd(d) + "，"); if (l.isEmpty()) return b + "沒有行程"; for (Plan.Item i : l) b.append(i.all ? "" : p.clock(i.begin) + " ").append(i.title).append("、"); return b.substring(0, b.length() - 1); }

    private void row(Plan.Item i, float x, float y, float room, float size, float lh) {
        int k = i.color(night);
        if (i.all || i.end - i.begin >= 86400000L) { box(x, y + 1, room, lh - 2, 5, tint(k)); text(i.title, x + 6, y + lh / 2, size, k, room - 9); return; }
        box(x, y + (lh - size) / 2, 3.5f, size, 2, k);
        float q = text(p.clock(i.begin), x + 8, y + lh / 2, size, k, room); text(i.title, x + 8 + q + 5, y + lh / 2, size, ink, room - q - 13);
    }

    /** 一天一格，栗子在第八格。 */
    Bitmap book(LocalDate first) {
        list = p.list(first, first.plusDays(7)); LocalDate last = first.plusDays(6);
        long q = (first.toEpochDay() - p.week(today).toEpochDay()) / 7; head(Plan.md(first) + " – " + Plan.md(last), q == 0 ? "" : q == 1 ? "下週" : q == -1 ? "上週" : "點這裡回這週");
        float top = 52, cw = (w - 16) / 2, ch = (h - top - 8) / 4, lh = 18; int max = Math.max(1, (int) ((ch - 6 - 25) / lh));
        for (int i = 0; i < 8; i++) {
            float x = 8 + (i % 2) * cw + 2.5f, y = top + (i / 2) * ch + 2.5f, a = cw - 5, b = ch - 5;
            if (i == 7) {
                f.setShader(new LinearGradient(0, y, 0, y + b, night ? 0xFF1B2542 : 0xFFFBF0DA, night ? 0xFF2B365A : 0xFFF6E2BC, Shader.TileMode.CLAMP)); g.drawRoundRect(x, y, x + a, y + b, 13, 13, f); f.setShader(null);
                int s = g.save(); android.graphics.Path clip = new android.graphics.Path(); clip.addRoundRect(x, y, x + a, y + b, 13, 13, android.graphics.Path.Direction.CW); g.clipPath(clip); box(x, y + b - 8, a, 8, 0, night ? 0xFF7A5538 : 0xFFC08A52); g.restoreToCount(s);
                kuri(x + 6, y + b - 3, a * .5f, b - 8); say(x + a * .5f, y + 8, a * .5f - 8, y + b - 9); continue;
            }
            LocalDate d = first.plusDays(i); boolean is = d.equals(today); box(x, y, a, b, 13, d.getDayOfWeek().getValue() > 5 ? we : paper); if (is) ring(x, y, a, b, 13);
            float n = text("" + d.getDayOfMonth(), x + 9, y + 13, 17, is ? main : ink, a); text(Plan.wd(d), x + 14 + n, y + 14, 12.5f, soft, 40); box(x + 8, y + 24, a - 16, 1.2f, 0, line);
            List<Plan.Item> l = Plan.on(list, d); for (int e = 0; is && l.size() > max && e < l.size(); ) if (!l.get(e).all && l.get(e).end <= now) l.remove(e); else e++; /* 放不下時，今天先收起已經結束的 */ int k = l.size() > max ? max - 1 : l.size();
            if (max == 1 && l.size() > 1) { text("・" + l.size() + " 件", x + 30 + n, y + 14, 12.5f, main, a); k = 1; }
            for (int j = 0; j < k; j++) { past(l.get(j)); row(l.get(j), x + 8, y + 27 + j * lh, a - 13, 13, lh); }
            fade = 1;
            if (l.size() > k && max > 1) text("還有 " + (l.size() - k) + " 件", x + 8, y + 27 + k * lh + lh / 2, 12.5f, main, a);
        }
        return bit;
    }
    private void say(float x, float y, float room, float end) {
        List<Plan.Item> l = p.list(today, today.plusDays(1)); Plan.Item n = null; int left = 0; for (Plan.Item i : l) if (!i.all && i.begin > now) { if (n == null) n = i; left++; }
        String[] s = n == null ? new String[] {"今天沒有", "其他行程了"} : new String[] {"下一件", p.clock(n.begin), n.title}; for (int i = 0; i < s.length && y + 16 + i * 17 <= end + 2; i++) { float q = Math.min(room, wide(s[i], 13)); text(s[i], x + room - q, y + 8 + i * 17, 13, n != null && i == 1 ? main : ink, room); }
    }

    Bitmap month(LocalDate m, LocalDate first, int n) {
        list = p.list(first, first.plusDays(n)); head(m.getYear() + " 年 " + m.getMonthValue() + " 月", m.getMonthValue() == today.getMonthValue() && m.getYear() == today.getYear() ? "" : "點這裡回這個月");
        float top = 52, cw = (w - 16) / 7; if (p.clear()) { box(8, top - 2, w - 16, h - top - 6, 14, paper); } else box(8, top + 17, w - 16, h - top - 25, 12, paper);
        for (int i = 0; i < 7; i++) mid(Plan.wd(first.plusDays(i)), 8 + cw * (i + .5f), top + 9, 12, soft);
        top += 18; float ch = (h - top - 8) / (n / 7), lh = 14; int max = Math.max(1, (int) ((ch - 20) / lh));
        for (int i = 0; i < n; i++) {
            LocalDate d = first.plusDays(i); float x = 8 + (i % 7) * cw, y = top + (i / 7) * ch; boolean out = d.getMonthValue() != m.getMonthValue(), is = d.equals(today);
            if (d.getDayOfWeek().getValue() > 5) box(x, y + 1, cw, ch - 1, 0, we);
            if (i % 7 > 0) box(x, y, 1, ch, 0, line); if (i >= 7) box(x, y, cw, 1, 0, line);
            if (is) box(x + cw / 2 - 11, y + 2, 22, 16, 8, main); mid("" + d.getDayOfMonth(), x + cw / 2, y + 10, 12.5f, is ? on : out ? (soft & 0xFFFFFF) | 0x99000000 : ink);
            List<Plan.Item> l = Plan.on(list, d); int k = Math.min(max, l.size());
            for (int j = 0; j < k; j++) { past(l.get(j)); int q = l.get(j).color(night); box(x + 2, y + 20 + j * lh, cw - 3.5f, lh - 1.5f, 3.5f, tint(q)); text(l.get(j).title, x + 4, y + 20 + j * lh + (lh - 1.5f) / 2, 10, q, cw - 6.5f); }
            fade = 1;
            if (l.size() > k) { String s = "+" + (l.size() - k); text(s, x + cw - 3 - wide(s, 10), y + 10, 10, main, 30); }
        }
        return bit;
    }

    Bitmap next() {
        list = p.list(today, today.plusDays(15)); float side = Math.min(104, w * .3f);
        if (p.clear()) { box(8, 8, side - 10, 62, 16, paper); }
        text("" + today.getDayOfMonth(), 20, 32, 38, ink, side); text("星期" + Plan.wd(today), 20, 60, 13, soft, side);
        if (h < 135) kuri(64, h - 8, side - 62, h - 44); else kuri(12, h - 6, side - 14, h - 78);
        float x = side + 4, y = 10, a = w - x - 10, end = h - 10; box(x, y, a, end - y, 15, paper); y += 6; end -= 4; int shown = 0;
        for (int k = 0; k < 15 && y + 20 < end; k++) {
            LocalDate d = today.plusDays(k); List<Plan.Item> l = Plan.on(list, d); l.removeIf(i -> i.end <= now); if (k > 0) l.removeIf(i -> i.first.isBefore(d)); if (l.isEmpty() && k > 0) continue; if (k > 0 && y + 42 > end) break;
            text((k == 0 ? "今天" : k == 1 ? "明天" : k == 2 ? "後天" : "") + (k == 0 ? "" : (k < 3 ? " " : "") + Plan.md(d) + "（" + Plan.wd(d) + "）"), x + 11, y + 10, 12.5f, k == 0 ? main : soft, a - 60); y += 20;
            if (l.isEmpty()) { text("沒有其他行程了", x + 11, y + 11, 14, soft, a - 20); y += 23; continue; }
            for (int j = 0; j < l.size() && y + 21 < end + 3; j++) { boolean more = y + 44 > end + 3 && j < l.size() - 1; if (more) { text("還有 " + (l.size() - j) + " 件", x + 11, y + 11, 13.5f, main, a - 20); y += 23; break; } row(l.get(j), x + 11, y, a - 20, 15, 22); y += 23; shown++; }
            y += 3;
        }
        plus(w - 30, 30, 14); return bit;
    }
}
