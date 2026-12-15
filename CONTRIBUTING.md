# 參與貢獻

謝謝你願意幫忙！這個專案彙整全台 EMT 初訓與複訓場次，最需要的幫助是：

- **回報資料錯誤**：場次的日期、費用跟官網不一樣，請在網站上按「回報錯誤」，或開 issue。
- **新增或修正機構**：名單在 [`data/institutions.tsv`](data/institutions.tsv)，缺漏或網址改了都歡迎開 issue 或 PR。
- **寫解析器**：AI 擷取不穩的機構，可以在 `lib/collect/` 加一個專用解析器（參考 `redcross.ts`、`angel-wings.ts` 和它們的測試）。

## 開發環境

需要 Node 24 以上，步驟見 [README](README.md#開發)。不需要任何金鑰也能跑網站：沒有 `RESEND_API_KEY` 時信件會寫到 `data/outbox/`。

只想看網站長什麼樣子，用 `npm run demo` 放幾筆假場次就好。`npm run collect` 會連到各機構的真實網站，沒有 `GEMINI_API_KEY` 時 AI 來源會標成失敗。開發解析器時請用測試裡的範例 HTML，不要反覆抓真實網站。

## 送出 PR 前

```bash
npm run typecheck && npm run lint && npm test
```

- `lib/` 與 `scripts/` 由 Node 直接執行 TypeScript：相對 import 要寫 `.ts` 副檔名，不能用 `enum`、`namespace`。
- 日期一律用台灣日期字串 `YYYY-MM-DD`（`lib/dates.ts` 的 `todayTaipei()`）。
- 資料表只能新增（`lib/db.ts` 的 `CREATE TABLE IF NOT EXISTS`）。
- 介面文字用臺灣繁體中文。
- 更多規則見 [AGENTS.md](AGENTS.md)。

## 收集資料的界線（不接受違反這些的 PR）

- 遵守各網站 robots.txt；不繞過驗證碼、登入、WAF 或 403。
- 不讀取衛福部緊急醫療管理系統（ems.mohw.gov.tw），只放連結。
- 不收集 Facebook、LINE、Google 表單；不儲存聯絡人姓名電話、簡章全文或圖片。
- 報名一律連回機構官網。

## 行為準則

請友善、尊重地交流。參與本專案即表示同意遵守 [Contributor Covenant 2.1](https://www.contributor-covenant.org/version/2/1/code_of_conduct/)。

## Releases and diagnostics

Use Conventional Commits for squash titles. A `fix` increments the patch version, a `feat` the minor version and a breaking change the major version. Release Please maintains a version PR on main. Verified bot release PRs merge after CI. The resulting tag and GitHub Release are published automatically. Renovate may merge minor and patch updates after required checks. Major dependency upgrades and external contributions still need a maintainer.

Lighthouse CI audits the local production build of the homepage three times. The median must reach 75 for performance, 90 for accessibility and 90 for SEO. Download the Lighthouse artifact from the CI run within seven days.

Search `logs/web.log` for `runtime_error`. Browser exceptions and rejected promises are grouped by error type and generated line/column, up to five distinct reports per page load. Treat browser events as untrusted. The reporter omits messages, URLs, raw stacks and user content. Server events include the operation. Run `node --test .github/check-errors.mjs` to verify the payload locally.
