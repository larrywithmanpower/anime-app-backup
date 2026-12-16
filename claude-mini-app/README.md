# 追番進度管理：Claude 小程式版本

2026-12-16 做的 Claude 版本，跟原本的 Next.js App 讀寫同一張 Google Sheet（`larry` 分頁），不經過 Apps Script。

這個資料夾是**備份**。真正在用的是 Claude 上的兩個 artifact，改版時以 artifact 為準，再把檔案同步回來。

## 內容

| 資料夾 | 是什麼 |
| --- | --- |
| `tracker/` | Mac 桌面版（Claude 小程式）。`src.html` 是原始碼，`index.html` 是建置後實際發佈的檔案（多塞了繁簡轉換表）。 |
| `widget/` | iPhone 主畫面小工具。`widget.js` 是程式，`widget.json` 是設定。 |

## 跟原本 App 的差別

- 透過 Claude 的 Google Sheets 連接器直接讀寫試算表，所以不需要 Apps Script，也不用登入。
- 移植的功能：＋1（到已播集數就停住）、直接輸入集數、−1、新增／編輯／刪除、設定、gimy 觀看連結、封面圖。
- 新的視覺設計：白底＋朱紅色重點，深色模式自動切換；窄卡片會變成直式海報卡。
- 「這週會更新」區塊：在追分頁上方列出 7 天內會更新的劇。
- 還沒移植：行事曆切換、帳號登入。

## iPhone 小工具

- 顯示這週有新集的部數和清單，每列有「加一集」「減一集」。
- 大約每小時重新讀一次試算表。
- 第一次放到主畫面後，要在 iPhone 上允許它使用 Google Sheets。

## 安裝

- Mac：更新到最新版的 Claude 桌面 App（Mac 或 Windows，測試版功能），打開這個 artifact，從分享選單選「Install as app」。iPhone 不能安裝成 App。
- iPhone：在 Claude App 打開小工具的 artifact，照畫面加到主畫面。

## 注意

程式裡的試算表 ID 已換成 `YOUR_SHEET_ID`，因為這個 repo 是公開的。真正的 ID 只放在 Claude 上的 artifact 裡。
