# 新版扣點與學期保護啟用紀錄

日期：2026-12-01（台灣時間）。僅新版 pilot：Supabase yqogdgvkeghyuibydqhw、Vercel teacher-workspace-pilot。舊站未操作。

使用者確認用量已恢復，允許恢復線上驗收；在執行前，另行明確確認兩項能力的權限變更與私有排程。沒有把先前概括同意當作這次權限確認。

## 已執行

- 先執行唯讀 `pilot/supabase/checks/capability-readiness.sql`，確認 0044 與 0046 都尚未安裝。
- 安裝 0044 作業未交能力、0046 學期切換保護，SQL Editor 均回報成功。
- 安裝 0045 私有 pg_cron：`teacher-pilot-homework-overdue-v1`，UTC `10 16 * * *`（台灣每日 00:10），command 僅呼叫私有 worker，active=true。沒有新增 HTTP 入口、憑證或 service-role。
- 安裝後能力檢查兩項均 database_ready=true：四表與 RLS、追蹤欄位、教師限定入口、匿名禁止、私有 worker 不授權一般角色、學期版本表／觸發器與舊入口撤權均符合。
- 查詢確認啟用作業扣點班級數為 0、扣款來源紀錄數為 0。沒有直接替任何班級啟用扣款。
- Vercel pilot Production 的 `PILOT_HOMEWORK_OVERDUE_ENABLED`、`PILOT_TERM_SWITCH_GUARD_ENABLED` 設為 true，待新部署生效與網站驗收。

## 原資料一致性

針對既有虛構 B 班，核對原 53 張業務表與班級資料（54 個範圍、295 筆），排除本次新增追蹤欄位後，升級前後原值指紋相同：

`e5a35ca9ab86963504c7cad88d92768f4a941b426c27043747169e580c1e3b50`

此核對只輸出筆數／指紋，沒有輸出學生內容。新增歷史種子與技術版本是預期新資料，不把它們混入原欄位比較。

## 本機升級驗證

新增 `capability-upgrade.test.ts`：先建有學生、已移除學生、四態相關作業、出缺席與金幣帳本的 0043 資料庫，再升級 0044／0046，逐一核對所有既有欄位值不變。確認不自動啟用／扣款，歷史種子保留，revision 44 匯出能完整隔離還原，老師新切換入口可用且舊入口拒絕。完整 72 項測試通過。

## 尚待驗收

新部署與固定網址、老師設定頁、雙分頁過期切換、最後恢復原啟用學期。自然排程尚未實跑驗證，不能把建立 job 或手動呼叫冒充自然排程成功；既有本機扣款測試也不是線上實扣。
