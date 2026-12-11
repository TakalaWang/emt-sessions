# EMT 場次查詢：前端 UI/UX 重新設計提案（只提案，尚未修改）

依據：2026-12-11 的程式碼與線上 https://emt.takalawang.dev。狀態：**待討論**，定案後在獨立分支（PR）實作。

> 已在程式品質那一輪先處理、本提案不再重複的兩項：列表在 JS 載入前看不到（已改為純 CSS 進場，伺服器輸出直接可見）、`/subscribe?error=` 可顯示任意文字（已只顯示站內既有的錯誤訊息）。

---

## P0｜先修：影響第一眼和行動裝置的問題

### 1. 篩選後的列表變化要追得到
- **原問題（已暫時修正）**：`components/animated-list.tsx:11` 的 `initial={{ opacity: 0, y: 8 }}` 在伺服器端渲染時就寫進 HTML。線上首頁 141 個 `<li>` 全都帶著 `style="opacity:0.001;transform:translateY(8px)"`。手機網路慢或 JS 失敗時，整個場次列表是空白的。`app/institutions/page.tsx:30` 也一樣。
- **改法**：拿掉 `AnimatedItem`，改用 React 19.3 內建的 `<ViewTransition>`。Next 16 的 App Router 不用設定就能用（`node_modules/next/dist/docs/app/guides/view-transitions.md` 第 57 行）。每列包成 `<ViewTransition key={r.id} name={`s-${r.id}`} enter="fade-in" exit="fade-out" update="none">`：
  - 篩選後留下的列會平滑移到新位置。
  - 新進的列淡入，被濾掉的列淡出（約 200ms ease-out）。
  - 伺服器端渲染時直接顯示，不會先隱藏。
- **減少動態**：在 globals.css 加 `@media (prefers-reduced-motion: reduce){ ::view-transition-group(*){animation:none} }`。
- **效果**：首屏內容立刻看得到；換篩選條件時，使用者看得出哪些場次留下、哪些消失。現在的做法只有新掛上的列會動，被移除的列是瞬間不見，追蹤不到變化。

### 2. 換篩選條件時沒有「載入中」回饋（高）
- **問題**：`components/select-field.tsx:40` 選單一改就自動送出，但整頁沒有任何 `loading.tsx`，表單也沒有 pending 狀態。在手機上點選後，畫面要等伺服器回應才會變，使用者會以為沒反應。
- **改法**：在 `<Form>` 裡放一個小 client 元件，用 `useFormStatus()` 在 form 加上 `data-pending`（做法見 Next 的 form.md 第 244 行）。CSS 加 `main:has(form[data-pending]) [data-results]{opacity:.5;transition:opacity 150ms}`，結果數字旁邊顯示 lucide `Loader2`（`animate-spin`，`motion-reduce:animate-none`）。
- **效果**：點下去 100ms 內就看得到反應。

### 3. (?) 說明圖示要用 Popover，不能用 Tooltip（設計系統的前提）
- `@base-ui/react` 已經安裝，裡面有 `tooltip` 和 `popover`。但它自己的文件（`docs/react/components/tooltip.md` 第 419–425 行）寫明：tooltip 在觸控裝置上是停用的，資訊圖示應該用 **Popover 加 `openOnHover`**。
- PRODUCT.md 第 8 行說手機和電腦使用比例差不多，所以全站的 (?) 都要用 Popover。`components/smoothui` 裡沒有 tooltip 或 popover。
- **做法**：新增 `components/info-tip.tsx`（約 20 行），內容是 `Popover.Root` 加 `Popover.Trigger openOnHover delay={150}`，觸發按鈕是 `CircleHelp` size-4 的 icon button（觸控範圍至少 40px，`aria-label` 和說明內容一致），浮層套用既有的 `overlay-surface` utility，動畫用 `data-[starting-style]:opacity-0 data-[starting-style]:scale-95`，150ms。

---

## P1｜各頁提案

### 首頁 `/`（`app/page.tsx`）

| 現況（file:line，原文） | 問題 | 提案 |
|---|---|---|
| `:22`「彙整各機構官網公告的場次，依縣市、級別與日期篩選，報名一律連回原站。」 | 底下就是篩選器，這段是在描述介面本身；「以官網為準」在同一頁出現了 3 次（`:22`、`:34`、`layout.tsx:49`） | **刪掉**。h1 底下只留一行資訊：`141 場 · 今日更新`（用 lucide `RefreshCw` size-3.5） |
| `:34`「共 N 場。名額與報名狀態以各機構官網為準。」 | 跟頁尾重複 | 改成 `共 N 場`，後面放 `InfoTip`（「名額與報名狀態以各機構官網為準」）；頁尾保留原句 |
| `:35`「清除條件」純文字連結 | 看不出目前套用了哪些條件 | 換成條件晶片：每個已套用的條件顯示為 `臺北市 ×`（lucide `X`），最後一個是 `RotateCcw 清除`。晶片用 ViewTransition 進出，150ms |
| `:29-31` 日期要按「查詢」，但三個選單會自動送出 | 同一張表單兩種送出方式，讓人困惑；手機上「查詢」按鈕佔滿一整列（`col-span-full`） | 日期也在 `onChange` 時自動送出，**移除「查詢」按鈕**（不用 JS 的情況下選單本來就不能用，不必為它保留按鈕）；手機上省下一整列約 56px |
| `:25` 篩選面板在手機上不會固定 | 141 場往下捲之後，要回頂端才能改條件 | 手機上篩選列改成可收合：只顯示一排條件晶片和 `SlidersHorizontal` 按鈕，點開用 Base UI `Collapsible` 展開（高度動畫 200ms） |

**場次列 `components/session-list.tsx`**

- `:35` 日期區塊每一列都重複「N 月」，而且**沒有年份**。線上資料從 2026/12 跨到 2027/8，「1 月」到底是哪一年看不出來。
  → 改成**依月份分組**，加上 sticky 月份標題 `2027 年 1 月 · 38 場`（`sticky top-0 sm:top-[header 高度] bg-background/90 backdrop-blur`）。日期區塊只留「日」和「週X」，每列少一行字。
- `:55-58` 每一列都寫「資料更新 2026-12-11」。線上 141 列**全都是同一天**，完全是雜訊。
  → 刪掉。改成只有 `last_confirmed_at` 超過 3 天的列，才顯示 lucide `Clock` 加「N 天前確認」（amber-ink 色，不只靠顏色表達）。全站的更新時間放到上面那一行資訊裡。
- `:57`「AI 整理，以官網為準」線上大約出現 92 次（HTML 裡 184 次，含 RSC payload）。
  → 換成小徽章 `Sparkles` 加「AI」，旁邊放 `InfoTip`：「由 AI 從官網公告整理，日期請以官網為準」。這樣仍然符合 PRODUCT.md 原則 2「清楚但不搶戲」。
- `:60-66`「前往報名 ↗」用文字箭頭，而且在手機上獨佔一列（`col-start-2`），每列多約 44px，141 列加起來約 6,000px。
  → 手機上改成每列右上角的 icon button（`size="icon"`、lucide `ExternalLink`、`aria-label="前往報名（另開視窗）"`）；電腦版維持文字按鈕，但箭頭也換成 `ExternalLink`。
- `:45` 縣市徽章 → 前面加 lucide `MapPin` size-3。`:52`「N 小時」和「NT$」也換成 `Clock` 和 `Banknote` 小圖示，取代 ` · ` 串接，資訊一眼就能分開。
- `:19-24` 空狀態的文字太長 → 改成 `SearchX` 圖示（size-8 muted）、一行「沒有符合的場次」，加兩個按鈕：`清除條件`（主要）和 `機構目錄`（ghost）。

### 機構目錄 `/institutions`（`app/institutions/page.tsx`）

- `:21`「衛福部公告可辦理 EMT 訓練的機構。有自動收集的機構會列出近期場次，其餘請至官網查看。」
  → 刪掉後半句。h1 旁邊放 `InfoTip`：「有自動收集的機構會列出近期場次」。
- `:37` 線上 65 家裡，28 家顯示「近期 0 場」，22 家顯示「場次請至官網查看」。有場次的機構被埋在中間（`lib/queries.ts:34` 依縣市、名稱排序）。
  → 每列右側改成狀態欄：
  - 有場次：數字徽章（`CalendarDays` 加 `16 場`，accent 底色）。
  - 0 場：muted 色的 `—`。
  - link_only：只放 `ExternalLink 官網`。

  篩選列加一個「只看有場次」的 `Toggle`（Base UI 有提供）。
- `:36`「最高可辦理初級」整串文字 → 改成級別徽章 `EMT-2`，旁邊用 `InfoTip` 說明「最高可辦理級別」。縣市也改成 `MapPin` 徽章。
- `:41`「官網 ↗」→ `ExternalLink` icon button 加 `aria-label`。
- 同樣用 ViewTransition 取代 `AnimatedItem`。機構名稱用 `name={`inst-${id}`}`，點進詳細頁時，名稱從列表**滑到 h1 的位置**（shared element morph，250ms）。

### 機構詳細頁 `/institutions/[id]`

- `:16`「← 機構目錄」→ 換成 lucide `ArrowLeft` 加「機構目錄」。
- `:27` link_only 時只是一行沒有樣式的 `<p>`，`:29` 空狀態卻用 panel，兩者不一致 → 統一成同一個空狀態元件（圖示用 `Globe` 或 `CalendarX`），主要按鈕是「前往官網」。
- `:29`「新公告會在每天更新時加入」→ 收進 `InfoTip`。
- `session-list.tsx:51` 在 `inInstitution` 模式下，如果沒有時數和費用，會留下一個空的 `<div>`，畫面出現空白行 → 沒有內容就不要渲染。

### 到期提醒 `/subscribe`

- `:24` 三行說明 → 改成三個並排的圖示步驟（`Mail` 填 Email → `MailCheck` 確認信 → `BellRing` 到期前 1 年、6 個月、3 個月提醒），手機上直排；「不需要註冊帳號」做成一個小徽章。
- `:32-35` 隱私說明 → 縮成一行 `ShieldCheck`「不收姓名、身分證、證號」，加連結「隱私權說明」。「重寄管理連結」移到表單下方，用 ghost 按鈕。
- **表單錯誤會清空輸入（高）**：`app/subscribe/actions.ts:21` 驗證失敗時 `redirect('/subscribe?error=…')`，使用者填好的 Email、級別、日期全部消失，要重填。
  → 改用 `useActionState`：回傳 `{error, values}`，欄位錯誤顯示在該欄位下方（Base UI `Field.Error`，淡入 150ms），網址不再帶文字。
- `cert-fields.tsx:20`「推薦場次的縣市」→ 改成「縣市」，加 `InfoTip`「提醒信會附上這個縣市的近期場次」。

### 送出後 `/subscribe/sent`、確認頁 `/confirm/[token]`、刪除後 `/manage?deleted`、找不到頁面 `not-found`

- 目前都是 h1 加兩、三段文字（`sent/page.tsx:7-13` 一共三段）。統一成「結果頁」樣式：大圖示（`MailCheck` / `CircleCheck` / `Trash2` / `LinkOff`，size-10，進場 scale 0.9→1，200ms spring），一行主訊息，一個主要按鈕，次要說明收進 `<details>` 或 `InfoTip`。
- `sent:9` 的「同一個 Email 一天最多寄 5 封信」→ 收進 `InfoTip`。
- `confirm:16` 失效時的訊息有 70 多字 → 改成兩個按鈕：「重寄管理連結」和「重新填寫」，各附一行小字。

### 管理頁 `/manage/[token]`

- `:35-41` 寄信狀態用「｜」串在 muted 色的小字裡，「因寄信失敗……已暫停寄信」這種重要狀態幾乎看不見 → 改成狀態卡：
  - 寄送中：`BellRing`，綠色 accent。
  - 已停止：`BellOff`，muted。
  - 退信暫停：`TriangleAlert`，amber，旁邊直接放「恢復寄信」按鈕。
- `:30-32` 的 msg 和 welcome 提示框是靜態出現的 → 改用 Base UI `Toast`（右下角或手機底部，滑入 200ms，4 秒後消失）。welcome 那則要提醒使用者存網址，所以保留成頁內提示，並加一個 `Copy`「複製管理連結」按鈕，比文字叫人「把網址存起來」更直接。
- `:52` 每張證照都有 h3 標題，下面又是完整的可編輯表單，資訊重複 → 預設只顯示摘要列（`IdCard` 中級 · 2028-03-01 到期 · 臺北市），右邊放 `Pencil` 編輯按鈕，點開後用 `Collapsible` 展開表單（高度動畫 200ms）。
- `:57-65` 刪除用 `window.confirm` → 改成 Base UI `AlertDialog`（同一個套件裡就有，樣式能和網站一致）。`deleteAll`（`:101-110`）已經有勾選框了，不必再加對話框。
- `:96` 重新產生連結的說明 → 收進「重新產生管理連結」按鈕旁的 `InfoTip`。

### 關於 `/about`

- `:4` 用 `space-y-4`，h2 和上一段、下一段的距離一樣（都是 16px），標題沒有跟它的內容歸成一組 → h2 改成 `mt-10 mb-3`。
- 「怎麼收集」5 點改成「圖示加短句」清單：`CalendarClock` 每日一次、`Bot` 遵守 robots.txt、`Ban` 不收衛福部系統、`Sparkles` AI 整理需人工確認。每點限 20 字以內，細節收進 `<details>`。

### 頁首和頁尾（`app/layout.tsx`、`components/site-nav.tsx`）

- 手機上頁首不會固定（`layout.tsx:29` 是 `sm:sticky`），導覽列在 `flex-wrap` 下會換到第二行。375px 寬時頁首約 88px → 手機上改成 logo 加 4 個 icon tab（`CalendarSearch`、`Building2`、`BellRing`、`Info`），文字縮成 xs 放在圖示下方，固定在底部（`fixed bottom-0`，加上 `pb-[env(safe-area-inset-bottom)]`）。`layoutId` 指示器沿用。
- `layout.tsx:47` 的 `mt-16` 在短頁面（sent、confirm）上留白太多 → 改成 `mt-auto pt-10`。

---

## P2｜設計系統（跨頁面）

1. **元件**：在 `components/` 新增以下元件，全部用已安裝的 `@base-ui/react`，不新增依賴：
   - `InfoTip`（Popover 加 openOnHover）
   - `EmptyState`（icon、title、actions）
   - `ResultPage`（給 sent、confirm、deleted、404 用）
   - `Badge`（取代 `session-list.tsx:45` 這類寫死的 `rounded-full bg-secondary…`）
   - `Notice`（取代 `subscribe:16`、`manage:29-32` 和 `manage/[token]:30-32` 重複出現的提示框 class，共 5 處）
2. **間距**：目前 `main` 有 `space-y-4`、`-6`、`-8` 三種，容器寬度有 `max-w-xl`、`-2xl`、`-5xl` 三種，沒有規則。統一成：
   - 區塊之間：`space-y-8`
   - 區塊內：`space-y-3`
   - 欄位之間：`gap-4`
   - 列表頁用 `max-w-5xl`，表單和閱讀頁用 `max-w-xl`（about 也改成 xl）
3. **字級**：h1 統一成 `text-2xl sm:text-3xl`（目前散寫在 12 個檔案裡）。把它收成 `@utility page-title`，`section-title`（text-lg）也一樣收成 utility。內文用 base，資訊行用 sm，輔助文字用 xs，總共四級。
4. **圖示**：`lucide-react` 已經安裝，但我們自己的程式碼**一處都沒用**（只有 smoothui/select 有用）；目前用的是文字「↗」「←」。統一用 lucide，size-4，跟文字的間距 gap-1.5，純裝飾的圖示一律加 `aria-hidden`。
5. **動效**：
   - 列表、晶片、頁面切換：ViewTransition，200ms ease-out。
   - 浮層（Popover、Select）：150ms。
   - 展開收合：200ms。
   - 回饋提示（Toast）：200ms。
   - 全部遵守 reduced-motion：保留淡入淡出，拿掉位移。
   - 移除 `animated-list.tsx`。
6. **globals.css 清理**：`:13-23`（sidebar、chart 色）和 `:174-240` 的 `.dark` 區塊，全站都沒有用到（沒有深色模式切換）。後者還會讓 `.dark` 一旦被誤加時配色錯亂。建議刪掉，或之後真的要做深色模式時再完整設計。

---

## 建議 PR 切法（每個 PR 都可以單獨上線）

1. **PR-A**（P0）：ViewTransition 取代 AnimatedItem、篩選 pending 狀態、`InfoTip` 元件。
2. **PR-B**：首頁場次列（月份分組、刪掉更新日期、AI 徽章、手機 icon 按鈕、條件晶片、日期自動送出）。
3. **PR-C**：機構目錄和詳細頁（狀態欄、「只看有場次」切換、名稱 morph 動畫）。
4. **PR-D**：訂閱流程（`useActionState` 保留輸入、圖示步驟、結果頁元件）。
5. **PR-E**：管理頁（狀態卡、Toast、證照收合、AlertDialog）。
6. **PR-F**：設計系統（間距、字級 utility、Badge / Notice / EmptyState、手機底部導覽、CSS 清理）。

## 需要你先決定的地方

- **手機底部導覽列**：介面變動比較大，要不要做？
- **首頁拿掉「查詢」按鈕**：前提是接受不支援無 JS 使用。
- **證照表單預設收合**：每次修改要多點一下。