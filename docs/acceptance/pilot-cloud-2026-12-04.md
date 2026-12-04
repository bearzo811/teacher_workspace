# 新版雲端能力啟用紀錄

日期：2026-12-04，台灣時間。專案：teacher-workspace-pilot（yqogdgvkeghyuibydqhw），不涉及舊站。

使用者在說明 0053～0057 的能力、權限與保留開關界線後回覆「同意」。透過 Supabase SQL Editor 操作。

## 前置核對

- 工作台待辦、閱讀分項與自動補值日函式不存在。
- 無舊護照 missing_parent 欄位，學生容量函式仍為 15 人。
- 金幣帳本 29 筆。

## 已執行

1. 0053 工作台本班待辦及有版本檢查的作業確認。
2. 0054 閱讀／讀報選用分項。
3. 0055 純匯出版本銜接，維持護照兩態。
4. 0056 自動補值日能力與配對白板整合；未開啟任何班級。
5. 0057 新增／復原及值日容量 35，匯出與備份 revision 57。

SQL Editor 各批回覆 Success。0056 的警告來自刪除舊索引、改用代班工作占用索引，沒有刪除學生或業務紀錄。

## 雲端驗證結果

- 工作台、閱讀、自動補值日函式存在。
- 新增與復原函式保留 >=35 上限，值日 slot 約束為 1～35。
- 匯出與私有備份函式皆有 revision 57，沒有護照三態欄位。
- 自動補值日 enabled 班級數 0，帳本仍 29 筆，沒有回算或發幣。
- 匿名無權使用工作台、閱讀設定及代班設定；自動補值日資料表 RLS 開啟。
- 交易內驗證有效老師能讀自己的工作台待辦；對隨機非本班 ID 的三個入口皆回 42501。測試以 rollback 結束，不保存假資料。
- 一次直接從 authenticated 呼叫 private helper 被 private schema 拒絕，之後改以公開 RPC 驗證有效身份；該錯誤不是業務 RPC 故障。

## 界線

這是資料庫安裝與 RPC 隔離核對，不能當成完整 Google 登入／瀏覽器表單／實體白板驗收。全域 UI 未開啟，不更改各班商店、自動獎勵或扣點開關。新 UI、閱讀分項與代班自動模式的應用層開關仍需逐項核對後才可驗收，不因安裝 SQL 自動開啟。

## 應用相容性與開關

production 環境變數清單中未列 PILOT_WORKSPACE_UI_ENABLED、PILOT_READING_KINDS_ENABLED、PILOT_DUTY_AUTOMATION_ENABLED，未新增或修改這些開關。已以既有 Google 登入的虛構 B 班開啟實際工作台與閱讀頁，均成功載入；工作台名冊顯示 1／35。這是原介面相容性檢查，沒有提交表單或改變完成狀態，也不是新 UI 寫入驗收。

Vercel 專案綁定核對為 prj_lbJJpURTmeX4ALaO0upqX5hzTDdX（teacher-workspace-pilot），rootDirectory 為 pilot。CLI 從 pilot 子目錄部署會被解析為 pilot/pilot，該次在上傳前被拒絕。改用只含 pilot 來源的暫存父目錄及相同新專案綁定；排除 .env、node_modules、.next、.next-dev 與本機憑證，不使用根目錄舊站綁定。

另以本機從 0001～0057 建立的隔離資料庫比對 19 個關鍵函式：移除註解並正規化空白後計算內容指紋，雲端 19／19 相符，mismatches=[]。此核對補強手動 SQL 輸入的內容一致性，不取代操作測試。

## 部署結果

- 新版來源提交 3232774，僅部署 pilot。
- Vercel production：dpl_6KGVLXZUd32Z7yUoPhp8eNzQfN1N，READY。
- 正式別名：https://teacher-workspace-pilot.vercel.app 。
- /demo/review、/demo/settings 部署後皆 HTTP 200。
- 部署後透過既有登入再次開啟 /workspace，實際看到虛構 B 班名冊 1／35。
- 本次未改任何環境開關，未啟用全域新 UI，未改舊站。
