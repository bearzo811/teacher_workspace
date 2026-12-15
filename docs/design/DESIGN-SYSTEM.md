> 2026-12-11更新：定期檢核統一未完成／完成；缺家長確認已取消，下方歷史三態描述由此決策取代。

# 視覺系統與元件契約

狀態：**現況映射＋增量治理**，2026-12-09。不是已完成的統一 UI library；本次沒有新增 CSS tokens、套件或元件。決策依 [PRINCIPLES](PRINCIPLES.md)，互動依 [UX-PATTERNS](UX-PATTERNS.md)。

## 兩個使用表面，一套語意

老師端採淺色、高資訊密度、清楚表格與表單；白板採深色、遠距可讀、大觸控目標、低位操作。不要將白板深色值搬到後台，也不要將後台 14px 表格尺寸搬到白板。

舊站 Tailwind／元件位於 `src/`；新版沒有安裝相同 UI kit，不得假設舊站的 class、icon 套件或 tokens 可直接使用。新版主要是 CSS Modules＋行內動態樣式。

## 現況色彩映射

以下值是程式現況，不代表互相不同的值已獲產品認可。選用時先沿用所在表面的既有語意；跨頁新建用法須遵守「目標收斂」段落。

| 角色 | 目前值／變數 | 程式來源 | 判定 |
| --- | --- | --- | --- |
| 後台主要文字 | `--ink: #172033` | `pilot/app/workspace/workspace.module.css` `.root` | 外框基準 |
| 後台主要文字另一套 | `--preview-ink: #172b45`、`--contact-ink: #172b45` | `workspace/visual.module.css`、`contact-book/visual.module.css` | 既有並存，應增量收斂 |
| 後台次要文字 | `--muted: #526175`；另有 `#52657c` | 同上 | 漂移，不新增第三套近似色 |
| 主要操作 | `--accent: #174ea6`；hover `#123e85`，部分頁 `#103e86` | 外框、聯絡簿視覺樣式 | 以既有藍色為基準，hover 差異為債 |
| 底色／內容面 | `--canvas: #f4f6f9`、`--surface: #fff` | 外框；通用層又用 `#f4f6fa` | 現況差異，非新頁創新空間 |
| 選取／控制框 | `--selected: #eaf0fc`、`--control: #718096` | 外框 | 選取、邊界及文字不可混作同色 |
| 分隔線 | `--line: #d8dee8`；另一套 `#d6dfeb` | 外框／視覺層 | 不用粗框分隔所有資訊 |
| 成功／錯誤 | `--success: #12633c`、`--error: #a61b2b` | 外框 | 部分頁仍用 `#145c35`／`#9f2337`，需審查 |
| 白板底／內容 | `#071020`、`#111e33` | `pilot/app/display/*/view.tsx` | 現況硬編碼，尚無完整語意 token 層 |
| 白板主／次文字 | `#eef5ff`、`#cbd5e1` | 白板各頁、`display.module.css` | 必須量實際背景對比 |
| 白板完成 | `#a7f3d0`／`#6ee7b7`；已勾底 `#175443` 等 | 聯絡簿／午餐 | 意義相近但值未統一 |
| 白板操作／選人 | `#155a80`＋`#edf5ff`；座號 `#fbbf24`＋深字 | 白板樣式與 view | 主要動作及身分選取用途分開 |

### 狀態色是業務語意，不是裝飾

- 作業四態：來源 `pilot/lib/homework.ts`、`workspace/homework/review.module.css`。未交偏紅、待確認偏藍、未訂正偏黃橙、完成偏綠；始終保留狀態文字。
- 閱讀三態：來源 `pilot/lib/reading.ts`、`workspace/reading/review.module.css`；目前未完成 `#9f2337/#ffe9ed`、缺家長 `#873d08/#fff0dc`、完成 `#145c35/#e7f4ec`（前景／底）。不能借用「警告」色就改變缺家長的狀態語意。
- 護照二態：空格／勾選，保留 accessible name；不能為了共用三態元件而多造狀態。
- 取消是既有完成的反向操作，不應一律套永久刪除的紅色警告；商品移除與永久清除則需要不同風險表現。

## 字體、密度、間距與表面

| 項目 | 現況映射 | 新修改的使用規範 |
| --- | --- | --- |
| 字型 | 新版 root `system-ui, sans-serif`；工作台補 `-apple-system,"Noto Sans TC"` | 沿用系統繁中文字體；不擅自下載新字型 |
| 後台字級 | 外框 body 15px；通用 h1 26px、h2 18px、表格 14px；部分 review 自定 h1 22px、表格 13px | 頁面標題／章節／內容／輔助四層即可；既有 22/26 差異不是新規範 |
| 行高／字重 | body 約1.55–1.6；數值、姓名常600–700 | 長中文1.4–1.6；主要內容比元資料醒目，不全頁粗體 |
| 白板字級 | `pilot/lib/display-settings.ts`：`base_font` 16–32、預設22；`displayText()`乘 `--pilot-display-scale` | 用既有縮放，不以瀏覽器50%當解法；含 clamp 與版面容量一併驗 |
| 低高度白板 | `display.module.css` 及 `display/debts/view.module.css` 在寬≥651、高≤850時對聯絡簿／待完成部分字級設上限 | 現況適應規則；會削弱使用者加大效果，屬待優化例外，不全面複製 |
| 間距 | 外框 `--space:8px`；各頁常4/8/12/16/20/24/28/32 | 優先沿用 4/8/12/16/24/32 的最小集合；20/28既有例外，不新增無理由數值 |
| 圓角 | 外框 `--radius:8px`；控制6px；表格4–5px；白板8–12px | 按角色選一種，不為同類按鈕另造更圓變體 |
| 陰影 | 閱讀浮層 `0 4px 12px #17203326`；固定欄有細陰影 | 僅表達浮層／捲動邊界，不替所有面板加陰影 |
| 寬度 | 工作台220px側欄；多數內容 max1100–1500；Today max1600 | 密集表格允許更寬；短表單依內容限寬，不把輸入框拉滿整頁 |

以上「新修改規範」為治理選用準則，不代表已批次改寫現有 CSS；品牌或整體視覺變更另提案。

## 按鈕與表單

目前存在實心白字藍底（聯絡簿）、淺藍深字（商品）、白底框線（次要動作）三種用法。**不把名稱叫 primary 就視為一致。**

新頁：優先重用同一工作流程既有按鈕；跨流程新建時，提交／儲存採既有高對比主要動作，低頻進階或返回採次要動作。暫不創造新的全站 `Button` 抽象或 palette；集中元件的方案需列影響頁、loading／disabled／focus／destructive 變體再批准。

- 老師滑鼠密集矩陣目前32–36px控制，是實作密度，不宣稱符合觸控。觸控目標預設至少44×44 CSS px，按鈕文字與圖示不能互相蓋住。
- 白板高頻操作優先56px以上；本專案實體觸及尚未定出統一高度，不用一個px值宣稱所有白板可按到。
- disabled、loading 必須保持可辨識；不能只把白字放到白底。區分尚缺設定、未授權、沒有資料與儲存中。
- 輸入欄有持續標籤；數值、日期、長文字依內容限寬；錯誤保留值。

## 元件重用登錄

| 現有元件／入口 | 責任 | 重用限制與驗收 |
| --- | --- | --- |
| `workspace/shell.tsx` `WorkspaceShell` | 側欄、位置、窄螢幕導覽 | 不在各頁重做側欄；列印排除 |
| `workspace/visual-content.tsx` | 共用視覺路由白名單 | 新路由需明示決定；不要靠加白名單掩蓋局部樣式衝突 |
| `workspace/submit.tsx` `Submit` | form action 的 pending／disabled | 不會自動處理一般 onClick 非同步；須另外設鎖與結果 |
| `workspace/auto-query-form.tsx`、`app/components/date-picker-behavior.tsx` | 查詢日期自動導航、原生 picker 點擊增強 | 保留原生回退、鍵盤、未儲存保護；勿另裝日期庫 |
| `workspace/homework/matrix-scroll.tsx` `MatrixScroll` | 上方單組輔助捲軸、拖動、左右按鈕 | 固定學生欄由消費頁設定；拖動超過6px抑制誤點；測觸控及鍵盤 |
| `workspace/homework/review.tsx` 的內部 `StatusCell` | 四態作業編輯、快速檢核 | 不是已匯出的通用元件；不要從其他頁直接複製整份檔案 |
| `workspace/learning-status-cell.tsx` `LearningStatusCell` | 閱讀三態浮層、儲存與焦點還原 | 目前耦合閱讀CSS／狀態；不拿來替代二態護照 |
| `workspace/passports/review.tsx` `PassportReview` | 二態週次矩陣、個人完成率 | 一般版面沿用此契約，不新增閱讀的缺家長狀態 |
| `workspace/debts/order-editor.tsx` `OrderEditor` | 個人優先順序 | 拖曳＋方向鍵／Home／End／Escape，失敗保留 |
| `display/contact-book/personal.tsx` `ContactPersonal` | 個人操作與班級進度同步 | 有 scoped server action、部分成功與復原；不是通用後台 Submit |
| `display/commerce-action.tsx` `CommerceAction` | 購買／申請使用的原地回饋與可重試請求 | 沿用既有RPC；暫存同分頁原價格／版本，不能省略或拿新ID重試未知結果；只由明確成功更新狀態 |
| `display/lunch/task-button.tsx` `LunchTaskButton` | 午餐直接勾選、取消語意 | 姓名與任務accessible name、等待不閃整頁 |
| `display/layout.tsx`、`display/navigation.tsx` | 大屏縮放、固定底部分頁 | 不在單頁多做上方成人返回入口 |

## 目標收斂：尚未實作

目標是「primitive值 → 表面語意 → 元件語意」三層，老師與白板可使用不同值但共享語意角色。不是現在已有三層tokens。

建議順序：先對齊現有 ink／muted／line／accent 別名，再收斂主要／次要按鈕與 feedback，最後處理狀態格與浮層。一次遷移一個垂直流程，留前後圖及回退點。不批次刪除 `!important`、行內style或舊版回退；其中部分是刻意隔離／動態幾何。

新 token／變體提出時，附用途、目前對應位置、為何現有值不足、可用狀態及對比驗證。只有一個靜態間距差異時優先修正排版，不新增 token 解決個案。

## 2026-12-14 舒適版工作桌探索（僅預覽）

使用者同意先看`/demo/workspace/calm`，尚未核准全站套用。`pilot/app/workspace/calm.module.css`覆寫原有角色別名：ink `#30332f`、muted `#62675f`、accent `#315e58`、canvas `#f8f7f3`、surface `#fffefb`、selected `#e8eee8`；圓角／間距沿用原工作台尺度。原state model、語意控制、狀態紅綠與正式樣式不變；不將這組原型值視為正式品牌規範。此variant重用既有preview元件，CSS只附加到該路由。

## 2026-12-14 老師端字體尺度（已確認，先套用舒適版預覽）

集中定義於`pilot/app/workspace/typography.module.css`的`.teacher`，目前由`/workspace/today`與`/demo/workspace/calm`採用，其他後台與大屏尚未遷移。`--teacher-text-title`28px／700、`--teacher-text-section`20px／600、`--teacher-text-body`16px／400（姓名與項目700，2026-12-15確認）、`--teacher-text-control`15px、`--teacher-text-caption`14px。一般行高1.6，標題1.35，區塊1.4；數字採tabular-nums。字型優先裝置上的Noto Sans TC，接system-ui、Apple系統、Microsoft JhengHei與sans-serif，不另下載字型或保證所有裝置已有Noto。

新老師端設計沿用這五個角色，不為個別元件再加12／13／17等孤立字級；必要例外先說明用途。窄螢幕保留字級，改換行或控制項位置。舒適版待辦列於容器740px以上同行，較窄時控制項移到內容下方，維持原欄位與操作。此規範尚不表示全部正式頁面已統一，也不適用學生大屏的遠距尺度。

### 2026-12-15 今日工作台正式採用
使用者確認舒適版並授權正式套用。appearance.ts合併既有class與calm樣式，正式Today和預覽共用；shell僅在/workspace/today使用此組樣式，其他頁維持原外觀。正式檢核表單、核銷註記、分頁與摘要日期沿用原控制，只補對應字級與窄幅排列，不替換資料或互動。此授權不是全站品牌改版。

## 2026-12-15 工作台圖示
共用WorkspaceIcon使用24格SVG、2px線條與currentColor；一般圖示20px、側欄收合箭頭22px，避免Unicode三角與星號受字型影響。圖示為裝飾、aria-hidden，操作名稱與aria-expanded／pressed保留於按鈕；收合整列最少44px。收藏填色只反映既有選中狀態。不新增圖示套件。

## 2026-12-15 全新版老師後台採用舒適風格
使用者明確授權整個老師後台，本段取代前述只限Today及預覽的範圍。整個workspace共用舒適外觀，Today及紙本保留各自呈現；舊站、學生大屏、登入及開發者管理不在本次老師工作台改版範圍。
功能CSS的中性色及主操作色接入typography.module.css的teacher語意變數，保留fallback；不以style字串選擇器猜按鈕用途。頁標題28／700、區塊20／600、內容16、控制15、補充14。密集矩陣維持欄寬與捲動，表身15、表頭及狀態可14，不為統一外觀放大所有格子。
未交紅、待確認藍、訂正橘、完成綠、低分及危險操作保留語意色。日期、固定欄、浮層、拖曳、自動儲存及版本保護不改。WorkspaceVisualContent預設涵蓋老師頁面，排除Today與紙本；示範後台同步使用相同tokens。新增老師頁面應沿用語意變數，不再硬填舊藍灰色。
