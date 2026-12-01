# 版本衝突無限重試修正

日期：2026-12-01。新版雲端雙分頁驗收實際發現：第一次切換成功，第二個過期頁面一直顯示儲存中。資料庫仍保留第一次選擇，但 PostgREST 14.18 的連線反覆進入 aborted transaction。

## 原因與修正

先前自行用 SQLSTATE 40001 表示業務版本過期。這是 serialization_failure，PostgREST 14 會將它視為可重試，舊憑證不可能變新，因而持續重跑。PGlite 直接 SQL 測試不經過 HTTP 服務，所以沒有暴露這個服務層問題。

依 [Supabase 官方排錯文件](https://supabase.com/kb/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions-77326b)，業務衝突改用 PT409，對應 HTTP 409，不應使用 40001。保留真正由 PostgreSQL 引擎產生的交易錯誤語意，不攔截或改寫它們。

新增 0047，僅更新八個明確列出的現有函式內的業務錯誤代碼：學期切換、班級暫停／復原、值日發布、自願代班申請／審核、欠繳排序、大屏外觀、午餐影音。函式 ID、參數、grants、security definer 與 search_path 均保留；不新增授權、不更改交易或獎勵規則。缺少必要函式或遇到未知定義會整批停止，可重跑已修正版本。

三個會辨識衝突的老師端 action 同時接受 PT409 與舊 40001，以便顯示重新確認提示。其他入口仍保留原本失敗處理，不宣稱新增了全部功能的專屬衝突介面。

## 驗證與現況

本機升級測試核對函式 ACL、security definer、search_path 與函式身分前後相同，重跑補丁成功；八個目標函式不再有自訂 40001。實際觸發學期、大屏設定及班級狀態衝突時回 PT409，拒絕後原狀態不變。完整 73 項測試與 production build 通過。

0047 已於新版 SQL Editor 套用成功。線上目錄檢查：自訂 40001 函式 0、PT409 函式 8。對應應用 1c4a48a 已部署 Ready，固定網址指向 dpl_84dDEKGiWM1fM9ZrHMpDvdrHrodF。雙分頁重測成功顯示 `error=changed` 與「這次沒有切換」，不再一直儲存中；最終原啟用學期已恢復。唯讀 readiness SQL 也加入 nonretrying_conflict 檢查，防止只有安裝 0046 就誤判為可上線。

既有卡住的 PostgREST 連線不會因修正函式就保證結束。曾定位這次驗收 PID 2158349，自動核准審查拒絕終止操作，因此提出具體確認並繼續不受影響的修正，未繞過或重試。最終查詢確認該驗收連線已自行結束，不需再核准終止；沒有執行 pg_terminate_backend、重新啟動資料庫或停止其他連線。
