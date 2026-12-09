# 專案協作規範

- 所有 UI／UX 設計、介面修改、設計審查及前端工程任務，開始前完整閱讀根目錄 `UIUX_GUIDELINES.md`，並閱讀 `docs/ux/PROJECT_CONTEXT.md`。
- `UIUX_GUIDELINES.md` 是使用者於 2026-12-02 明確採用的設計與前端工程基準；相關舊文件有衝突時，以此新規範及使用者最新明確決策為準。這不授權改變業務規則、資料契約、權限或部署界線。
- 重要決策比較可行方案並記錄原因、取捨與待驗證假設；低風險可逆調整自主完成，不逐項請示。
- 修改後從 UX 審查者角度重新檢查，執行適用驗收並修正問題；未驗證的狀態或裝置明確標示，不宣稱已通過或完整符合 WCAG。
- 新版應用位於 `pilot/`，舊站在根目錄及 `src/`。新版 UI 改版不得順便修改舊站、共用登入或資料庫，亦不得使用根目錄的舊 Vercel 綁定部署新版。
- 產品範圍、目前已確認的設計決策與技術現況見 `docs/ux/PROJECT_CONTEXT.md`；新增決策需區分使用者已確認與設計建議。

## Product Design & UI/UX Governance

本專案採用 Design-driven Development。所有涉及使用者介面、資訊架構及互動流程的變更，必須遵循專案設計規範。

### Required Context

依照任務類型讀取相關文件，不要求每次任務讀取以下全部文件：

- 產品定位與需求分析：`docs/PRODUCT.md`
- 設計決策：`docs/design/PRINCIPLES.md`
- 視覺與元件實作：`docs/design/DESIGN-SYSTEM.md`
- 操作流程與互動：`docs/design/UX-PATTERNS.md`
- 設計方向探索：`docs/design/REFERENCES.md`
- UI 審查與驗收：`docs/design/REVIEW.md`

本次現況盤點與待改善事項：`docs/design/AUDIT-2026-12-09.md`。這是有日期的證據快照，不是永久設計規範或全站驗收通過證明。

小型視覺修正讀取相關 Design System 章節；互動修正另讀 UX Patterns；新增頁面或重大方向再讀 Product、Principles 與必要的 References。交付依 Review 選擇適用驗收，避免每次讀取全部設計文件。

`UIUX_GUIDELINES.md` 維持通用設計基準；`docs/ux/PROJECT_CONTEXT.md` 保存已確認的產品決策與技術現況。歷史紀錄有相互取代的內容，應以最新明確決策為準；不得把建議或未驗證狀態當成已確認規範。

### Implementation Workflow

1. 理解使用者需求與核心任務。
2. 檢查既有頁面、元件與 Design Tokens。
3. 確認資訊架構與操作流程。
4. 優先重用既有設計模式。
5. 實作符合設計系統的介面。
6. 驗證實際渲染結果與互動狀態。
7. 依照設計審查規範修正問題。

### Constraints

- 不得自行引入新的視覺語言。
- 不得以通用 Dashboard 模板取代產品設計。
- 不得為了視覺效果犧牲操作效率。
- 不得無理由新增 Design Tokens 或元件變體。
- 不得將既有的不一致設計直接視為正確規範。
- 重大設計方向變更須先提出方案與取捨，取得使用者確認。

### Scope

純後端、資料庫或不涉及介面的修改，不需要讀取全部設計文件。

小型 UI 修正可直接依照既有規範實作，不需要進行完整設計提案。

新增頁面、重構介面或重大功能變更，必須執行完整設計流程。

### Maintenance

- 任務交付時，同步更新受影響文件；實作值與目標值分開標示，不以文件假裝已完成重構。
- 新增決策依 `docs/design/PRINCIPLES.md` 的決策紀錄格式，寫入 `docs/ux/PROJECT_CONTEXT.md`；設計債及驗證證據依 `docs/design/REVIEW.md` 記錄。
- 不將學生個資、登入憑證或配對碼放進設計範例、截圖與審查報告。
