# 栗子行事曆

倉鼠「栗子」的手帳行事曆，和自己的 Google 日曆雙向同步。網頁：https://bacon-sys.github.io/kuri-calendar/

- 這裡只有程式，沒有任何行程、網址或密碼。
- `web/`：網頁版，也能在電腦上安裝成獨立視窗。
- `google/Code.gs`：放進自己的 Google Apps Script，當成日曆的窗口。

## 第一次設定

1. 用要同步的 Google 帳號打開 script.new，貼上 `google/Code.gs` 的全部內容，存檔。
2. 左側「服務」旁按 ＋，加入 **Google Calendar API**。
3. 上方函式選 **start** 並執行。看到「全部通過」後，抄下 16 個字的密碼（只會顯示這一次）。
4. 「部署」→「新增部署作業」→ 網頁應用程式，執行身分選**我**，誰可以存取選**所有人**，複製 `/exec` 網址。
5. 打開網頁，填入網址和密碼。

## 把 Google Tasks 的待辦放進手帳

1. 在同一份 Apps Script 換成新版 `google/Code.gs`，「服務」再加入 **Google Tasks API**。
2. 函式選 **update** 並執行，依畫面授權。不會產生新密碼。
3. 「部署」→「管理部署作業」→ 鉛筆 → 版本選「新版本」→ 部署。網址不變，各台裝置不用重新連線。

## 手機 App
行程直接讀寫手機裡已經同步的 Google 日曆（`android/`），不必貼網址，沒有網路也能看、能記。提醒和三種主畫面小工具也在裡面。只有要看 Google Tasks 待辦時，才需要在設定裡接上窗口網址和另一組密碼。

- 每次推上 main 會打包，並在模擬手機上實際操作一遍（`tests/emu.py`），畫面放在 `ci-shots` 分支。
- repo 的 Secrets 有 `KURI_CAL_KEY` 時，會簽章並放上 Releases。簽章不能放進 repo，弄丟了就不能直接蓋過舊版。

## 網址和密碼等於鑰匙

拿到的人可以看、也可以改你的行程，不要貼到公開的地方。Google 那邊只存密碼的指紋。
某一台不用了，在「設定 → 裝置和密碼」停用那一台；懷疑外流時，在 Apps Script 執行 `resetAll`，所有密碼馬上失效。

## 快速鍵

`D` 日　`W` 週　`X` 三週　`M` 月　`T` 今天　`N` 新增　`/` 搜尋　`←` `→` 翻頁　`R` 同步

## 測試

```
TZ=Asia/Taipei node tests/core.test.js
TZ=Asia/Taipei node tests/google.test.js
python3 tests/web_e2e.py 截圖資料夾
```

字型：jf open 粉圓（`web/huninn-LICENSE.txt`）。
