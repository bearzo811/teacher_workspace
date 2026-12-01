# 新版扣點與學期保護啟用紀錄

日期：2026-12-01（台灣時間）。僅新版 pilot：Supabase yqogdgvkeghyuibydqhw、Vercel teacher-workspace-pilot。舊站未操作。

使用者確認用量已恢復，允許恢復線上驗收；在執行前，另行明確確認兩項能力的權限變更與私有排程。沒有把先前概括同意當作這次權限確認。

## 已執行

- 先執行唯讀 `pilot/supabase/checks/capability-readiness.sql`，確認 0044 與 0046 都尚未安裝。
- 安裝 0044 作業未交能力、0046 學期切換保護，SQL Editor 均回報成功。
- 安裝 0045 私有 pg_cron：`teacher-pilot-homework-overdue-v1`，UTC `10 16 * * *`（台灣每日 00:10），command 僅呼叫私有 worker，active=true。沒有新增 HTTP 入口、憑證或 service-role。
- 安裝後能力檢查兩項均 database_ready=true：四表與 RLS、追蹤欄位、教師限定入口、匿名禁止、私有 worker 不授權一般角色、學期版本表／觸發器與舊入口撤權均符合。
- 查詢確認啟用作業扣點班級數為 0、扣款來源紀錄數為 0。沒有直接替任何班級啟用扣款。
- Vercel pilot Production 的 `PILOT_HOMEWORK_OVERDUE_ENABLED`、`PILOT_TERM_SWITCH_GUARD_ENABLED` 設為 true，已部署生效。

## 原資料一致性

針對既有虛構 B 班，核對原 53 張業務表與班級資料（54 個範圍、295 筆），排除本次新增追蹤欄位後，升級前後原值指紋相同：

`e5a35ca9ab86963504c7cad88d92768f4a941b426c27043747169e580c1e3b50`

此核對只輸出筆數／指紋，沒有輸出學生內容。新增歷史種子與技術版本是預期新資料，不把它們混入原欄位比較。

## 本機升級驗證

新增 `capability-upgrade.test.ts`：先建有學生、已移除學生、四態相關作業、出缺席與金幣帳本的 0043 資料庫，再升級 0044／0046，逐一核對所有既有欄位值不變。確認不自動啟用／扣款，歷史種子保留，revision 44 匯出能完整隔離還原，老師新切換入口可用且舊入口拒絕。完整 72 項測試通過。

## 網站驗收結果

第一輪 1132939 部署 Ready：dpl_5QDKPFZswrCAmDLUE3KrD565SKKx。老師扣點設定頁可載入，保存「未啟用」成功，沒有開啟班級扣款。

雙分頁驗收發現 PostgREST 14 對自訂 40001 無限重試的真實問題，已另以 0047 修正八個業務版本衝突入口，沒有更改權限，詳見 M1_Version_Conflict_Fix.md。修正版本 1c4a48a 部署 Ready：dpl_84dDEKGiWM1fM9ZrHMpDvdrHrodF，固定網址 teacher-workspace-pilot.vercel.app 已指向此版。

修正後實際用兩個分頁驗證：第一頁切換成功，第二頁提交舊版本會回到 `error=changed`，明示「這次沒有切換」，不再卡住。最後恢復原「驗收上學期（虛構）」為唯一啟用學期。保留兩個明確命名的未啟用測試學期：切換驗收乙／丙（虛構），沒有刪除其他資料。

最後再次核對啟用作業扣點班級數 0、扣款紀錄 0。既有卡住 PID 2158349 已自行結束，沒有執行被拒絕的終止操作，不需再取得終止授權。本輪完整回歸增至 73 項通過，Vercel production build 與固定別名確認成功。

驗收畫面保存在 `/private/tmp/teacher-pilot-term-conflict-fixed-20261201.png`、`/private/tmp/teacher-pilot-overdue-settings-20261201.png`、`/private/tmp/teacher-pilot-cron-installed-20261201.png`。這些為本機暫存證據，不是雲端自動備份。

## 尚待驗收

自然排程尚未實跑驗證，不能把建立 job 或手動呼叫冒充自然排程成功；既有本機扣款測試也不是線上實扣。各班仍需老師自己確認啟用扣點。其他模組整日瀏覽器 smoke test、實體白板與每日自動備份不包含在這次完成範圍。
