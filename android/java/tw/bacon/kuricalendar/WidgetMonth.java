package tw.bacon.kuricalendar;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

public class WidgetMonth extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { PendingResult p = goAsync(); new Thread(() -> { try { Bell.refresh(c); } finally { p.finish(); } }).start(); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { Widgets.one(c, id, WidgetMonth.class); }
}
