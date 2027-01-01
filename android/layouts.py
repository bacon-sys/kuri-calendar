#!/usr/bin/env python3
"""小工具的版面：圖由 Draw.java 畫好放在底下，上面疊透明的按鈕區。改了之後執行：python3 android/layouts.py"""
import os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'res'); NS = 'xmlns:android="http://schemas.android.com/apk/res/android"'
def at(**k): return ' '.join(f'android:{a}="{v}"' for a, v in k.items())
def lin(inner, w, h, o='horizontal', **k): return f'<LinearLayout {at(layout_width=w, layout_height=h, orientation=o, baselineAligned="false", **k)}>{inner}</LinearLayout>'
def hit(id, w, h, **k): return f'<FrameLayout {at(id="@+id/" + id, layout_width=w, layout_height=h, foreground="@drawable/tap", **k)}/>'
M = 'match_parent'
HEAD = lin(hit('home', '0dp', M, layout_weight=1, contentDescription='打開栗子行事曆') + hit('prev', '44dp', M, contentDescription='往前') + hit('next', '44dp', M, contentDescription='往後') + hit('add', '48dp', M, contentDescription='新增行程'), M, '48dp')
def page(body): return f'<?xml version="1.0" encoding="utf-8"?>\n<FrameLayout {NS} {at(id="@+id/root", layout_width=M, layout_height=M)}>\n<ImageView {at(id="@+id/img", layout_width=M, layout_height=M, scaleType="fitXY", importantForAccessibility="no")}/>\n{body}\n</FrameLayout>\n'
def w(p, t): open(os.path.join(R, p), 'w', encoding='utf8').write(t)
PAD = dict(paddingStart='8dp', paddingEnd='8dp', paddingTop='4dp', paddingBottom='8dp')
w('layout/w_book.xml', page(lin(HEAD + ''.join(lin(hit(f'd{i}', '0dp', M, layout_weight=1) + hit(f'd{i + 1}', '0dp', M, layout_weight=1), M, '0dp', layout_weight=1) for i in (0, 2, 4, 6)), M, M, 'vertical', **PAD)))
w('layout/w_month.xml', page(lin(HEAD + lin('', M, '18dp') + ''.join(lin(''.join(hit(f'd{r * 7 + i}', '0dp', M, layout_weight=1) for i in range(7)), M, '0dp', layout_weight=1, id=f'@+id/row{r}') for r in range(6)), M, M, 'vertical', **PAD)))
w('layout/w_next.xml', page(hit('home', M, M, contentDescription='打開今天') + hit('add', '52dp', '52dp', layout_gravity='top|end', layout_margin='4dp', contentDescription='新增行程')))
w('drawable/tap.xml', f'<ripple {NS} android:color="#33A85B24"><item android:id="@android:id/mask"><shape><solid android:color="#FFFFFF"/><corners android:radius="14dp"/></shape></item></ripple>\n')
w('drawable/note.xml', f'<vector {NS} android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">' + ''.join(f'<path android:strokeColor="#FFFFFF" android:strokeWidth="2.2" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="{p}"/>' for p in ['M6,5h12a2,2 0,0 1,2 2v11a2,2 0,0 1,-2 2H6a2,2 0,0 1,-2 -2V7a2,2 0,0 1,2 -2z', 'M4,10h16', 'M8.5,3v4M15.5,3v4', 'M8.5,14.5h3']) + '</vector>\n')
for n, a, b, mh in (('book', 250, 250, 220), ('month', 250, 250, 220), ('next', 250, 110, 90)): w(f'xml/w_{n}.xml', f'<appwidget-provider {NS} {at(minWidth=f"{a}dp", minHeight=f"{b}dp", targetCellWidth=4, targetCellHeight=4 if b > 200 else 2, minResizeWidth="220dp", minResizeHeight=f"{mh}dp", resizeMode="horizontal|vertical", updatePeriodMillis=1800000, initialLayout=f"@layout/w_{n}", previewImage=f"@drawable/p_{n}", description=f"@string/d_{n}", widgetCategory="home_screen")}/>\n')
