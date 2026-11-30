# 本機加密備份基礎

2026-11-30：新增 Node 專用 AES-256-GCM 封裝與本機工具。這不是每日雲端自動備份，也沒有新增網頁上傳、資料庫權限、排程、雲端金鑰或儲存空間。

加密前核對匯出紀錄的 SHA-256、班級、格式、筆數與帳本餘額；保留原始 payload 字串，不將大整數業務資料重新序列化。每次產生隨機 96-bit nonce，使用 256-bit 隨機金鑰及 128-bit 驗證標記；格式、演算法及金鑰指紋納入驗證。外層只含格式、演算法、金鑰指紋、nonce、tag、密文，不露出學生姓名、班級 ID 或表格內容。

讀取時限制容量、驗證欄位與 canonical base64，錯誤金鑰、修改、截斷、錯誤班級或不支援版本都拒絕。錯誤訊息不輸出內容或金鑰。這是功能驗證，非外部密碼學或隱私合規審查。

## 工具

從專案根目錄執行（路徑均為使用者自行指定的本機檔案）：

```sh
node --import tsx pilot/scripts/encrypted-class-backup.ts key /absolute/private-folder/backup.key
node --import tsx pilot/scripts/encrypted-class-backup.ts encrypt /absolute/export.json RECEIPT_SHA256 /absolute/private-folder/backup.key /absolute/archive.backup
node --import tsx pilot/scripts/encrypted-class-backup.ts verify /absolute/archive.backup CLASS_UUID /absolute/private-folder/backup.key
node --import tsx pilot/scripts/encrypted-class-backup.ts rotate /absolute/archive.backup CLASS_UUID /absolute/private-folder/old.key /absolute/private-folder/new.key /absolute/rotated.backup
```

金鑰檔必須放在專案外，不會輸出金鑰內容；連結回專案的目錄亦被拒絕。金鑰及新備份檔權限 600，拒絕過度開放權限或符號連結金鑰，既有檔案一律不覆寫。原始明文匯出不會被刪除。請自行分開保管金鑰；遺失金鑰便無法解密。此次只建立並刪除測試金鑰，沒有替使用者建立正式備份金鑰。

encrypt 完成前會以記憶體解密核對原始字串；verify 不輸出明文檔，直接在全新記憶體資料庫做完整隔離還原驗證，包含 53 張表、126 項外鍵、未綁定身分不可讀、臨時老師讀取名冊及再匯出比對。部分視覺預覽快照可測加密，但不能冒充完整還原成功。

rotate 只在記憶體解密、以不同新金鑰重新加密並核對原始字串，不產生明文檔，也不覆寫或刪除舊備份／舊金鑰。新檔仍可再用 verify 執行完整隔離驗證。確認所有需要保留的備份都完成輪替前，舊金鑰仍須保留；這個工具不自動管理雲端金鑰或保留期限。

## 驗證結果與剩餘工作

完整虛構學習快照 246 筆／16 位學生（含歷史名冊），實跑加密→解密→隔離還原通過；53 表、126 外鍵，businessDataMatches=true、unboundAccessBlocked=true、teacherRosterAndReexportPassed=true、restoresLoginAccess=false。另實測覆寫拒絕、錯誤金鑰、過度開放金鑰權限與 tag 修改拒絕；測試金鑰已清除。沒有讀取實際學生匯出檔。

另實跑換金鑰→新檔完整隔離還原，結果一致，舊備份位元組保持不變。自動測試亦涵蓋金鑰目錄符號連結繞回專案的拒絕、金鑰符號連結拒絕、nonce／tag／密文修改與不支援演算法拒絕，以及部分預覽不能冒充完整還原。

本輪 54 項全套測試及 production build 通過。工具未接入網站執行路徑，因此沒有新增線上入口或自動排程；雲端班級暫停／復原的瀏覽器驗收仍依使用者指示延後。

後續本機擴充：作業未交結算新增 schema revision 44（57 張業務表），解密／隔離工具按檔案版本選結構，同時保留 revision 41（53 表）支援；不要求使用者把舊檔轉成新版。此擴充未套用到雲端資料庫。

仍需雲端私有儲存與最小權限、正式金鑰保管／輪替與復原交接、排程與重試、成功／失敗監測、保留／刪除政策，以及實際備份的隔離演練，才能宣稱每日自動備份完成。
