# EMT 場次查詢

**全台 EMT（救護技術員）初訓、複訓場次，一頁查完。**

[![網站](https://img.shields.io/badge/網站-emt.takalawang.dev-1f7a4d)](https://emt.takalawang.dev)
![Node 24](https://img.shields.io/badge/Node-24-339933?logo=node.js&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=next.js)
![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white)
[![CI](https://github.com/TakalaWang/emt-sessions/actions/workflows/ci.yml/badge.svg)](https://github.com/TakalaWang/emt-sessions/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![網站首頁截圖](docs/screenshot.png)](https://emt.takalawang.dev)

每天自動彙整各訓練機構官網公告的 EMT-1、EMT-2、EMT-P 初訓與複訓（繼續教育）課程，可依縣市、級別、日期篩選，報名一律連回機構官網；也能訂閱證照到期 Email 提醒。

- **場次查詢**：依縣市、級別、類別、日期篩選，列出上課日期與機構公告費用
- **縣市頁**：每個縣市一頁，方便搜尋「臺中 EMT 複訓」直接找到
- **機構目錄**：全台訓練機構與可辦理的最高級別
- **到期提醒**：只收 Email、級別、到期日、縣市，到期前寄信提醒
- **回報錯誤**：每個場次都能一鍵回報，回報會寄到管理者信箱

## 開發

需要 Node 24.24.0 以上的 24.x 或 26.15.1 以上的 26.x（直接執行 `.ts`，不需要編譯）。

```bash
npm ci
cp .env.example .env     # 開發時大多可留空；信件會寫到 data/outbox/
npm run seed             # 匯入 data/institutions.tsv
npm run demo             # 放 12 筆假場次，不連外；要真實資料改跑 npm run collect（會連到各機構官網）
npm run dev              # http://localhost:3000
```

| 指令 | 用途 |
|---|---|
| `npm test` | 單元測試（`node --test`，測試檔在 `lib/**/*.test.ts`） |
| `npm run typecheck` | 產生路由型別並做型別檢查 |
| `npm run lint` | ESLint |
| `npm run remind` | 寄到期提醒並清理過期資料（`TODAY=YYYY-MM-DD` 可模擬某一天） |
| `npm run backup` | 備份資料庫 |
| `deploy/deploy.sh` | 部署到正式機，見 [deploy/README.md](deploy/README.md) |

## 目錄

| 路徑 | 內容 |
|---|---|
| `app/` | 頁面、server actions、API（`api/health` 健康檢查，`api/unsubscribe` 一鍵取消訂閱） |
| `components/` | 共用元件；`components/smoothui/` 是第三方元件原始碼，不要改 |
| `lib/` | 資料庫（`db.ts`，所有資料表都在這）、查詢、寄信、到期提醒、訂閱 |
| `lib/collect/` | 收集：禮貌抓取與 robots.txt、各站解析器、Gemini 擷取、驗證、寫入 |
| `scripts/` | 排程進入點：seed、collect、remind、backup |
| `deploy/` | launchd 設定、部署腳本與維運手冊 |
| `data/institutions.tsv` | 機構與來源網址名單（資料庫本身不進版控） |
| `docs/` | 設計紀錄與背景研究，見 [docs/README.md](docs/README.md) |

## 資料流

```
data/institutions.tsv ──seed──▶ SQLite（data/emt.db）◀──collect（每天 03:00：解析器或 Gemini）
網站（next start）讀寫 SQLite ── remind（每天 09:00）──▶ Resend（退信與垃圾信檢舉的地址由 Resend 自動封鎖）
```

全自動，不需要人工審核。場次狀態：`published`（上架）、`pending`（自動判定不上架：AI 給的日期在原文找不到，或資料不合理；開課後自動清掉）、`removed`（連續兩次收集都沒出現）。AI 來源原本有場次卻抽到零筆時當成失敗，不拿來下架。

## 必須遵守

- 遵守各網站 robots.txt；不繞過驗證碼、登入、WAF 或 403。
- 不讀取衛福部緊急醫療管理系統（ems.mohw.gov.tw），只放連結。
- 不收集 Facebook、LINE、Google 表單；不儲存聯絡人姓名電話、簡章全文或圖片。
- 訂閱只收 Email、級別、到期日、縣市。

產品定位與設計原則見 [PRODUCT.md](PRODUCT.md)。

## 參與貢獻

歡迎回報資料錯誤、補充訓練機構或幫忙寫解析器，請先讀 [CONTRIBUTING.md](CONTRIBUTING.md)。資安問題請依 [SECURITY.md](SECURITY.md) 私下回報。

## 授權

- 程式碼：[MIT](LICENSE)
- 機構名單（`data/*.tsv`）：[CC BY 4.0](data/LICENSE.md)，轉用請標示出處
- 各機構官網的課程公告著作權屬於原機構

## 版本維護

[更新紀錄](CHANGELOG.md) · [社群守則](CODE_OF_CONDUCT.md) · [部署與排程](deploy/README.md)

Renovate 設定在台北時間週一上午 8 點前提出例行相依套件與 GitHub Actions 更新。次版本與修補更新通過 CI 後可自動合併，主版本與外部貢獻仍需人工確認。正式機每三分鐘檢查一次，僅部署通過 CI 的最新 main。
