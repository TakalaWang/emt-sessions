<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## 專案規則

先讀 [README.md](README.md)（指令、目錄、資料流），部署與排程看 [deploy/README.md](deploy/README.md)。

- 改完跑 `npm run typecheck && npm run lint && npm test`。
- `lib/` 與 `scripts/` 由 Node 直接執行 TypeScript（型別剝除）：相對 import 要寫 `.ts` 副檔名；不能用 `enum`、`namespace`、建構子參數屬性。`app/` 與 `components/` 用 `@/` 別名。
- 日期一律是台灣日期字串 `YYYY-MM-DD`，用 `lib/dates.ts` 的 `todayTaipei()`；不要用伺服器本地時區。
- 資料表定義只在 `lib/db.ts`，只能新增（`CREATE TABLE IF NOT EXISTS`）。
- `components/smoothui/` 是第三方元件原始碼，不要改，也不在 lint 範圍。
- 硬性限制：遵守 robots.txt（`lib/collect/robots.ts`）；絕不讀取 ems.mohw.gov.tw（`lib/collect/fetch.ts` 已擋）；不繞過驗證碼、登入、WAF；不收集 Facebook、LINE、Google 表單；不儲存聯絡人姓名電話、簡章全文或圖片。
- 介面文字用臺灣繁體中文。
