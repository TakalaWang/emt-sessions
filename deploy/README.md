# 部署到正式機（macOS）

正式機是一台可以 ssh 登入的 macOS 主機（時區須為 Asia/Taipei）。專案放在 `~/code/emt-sessions`，Node 用 nvm 的預設版本（24.24.0 以上的 24.x 或 26.15.1 以上的 26.x），網站聽 `127.0.0.1:3210`，對外經 Cloudflare Tunnel 到正式網址（本站是 `https://emt.takalawang.dev`）。

在開發機的 `.env` 寫上 `DEPLOY_HOST=<ssh 主機名稱>`（或部署時用環境變數指定）。

## 自動更新

正式機的 `tw.emt-sessions.delivery` 每三分鐘執行 `deploy/pull.sh`，只接受本儲存庫 main 的 push 或 workflow_dispatch 成功紀錄。安裝與建置使用獨立暫存目錄。切換前再核對 main，保留前一版到 `~/code/emt-sessions-previous`。正式站首頁或 `/api/revision` 驗證失敗會還原程式，不還原資料庫。GitHub 的 Verify production 逾時會開立指派給維護者的 Issue。

查閱 `logs/delivery.log`。失敗版本記在 `~/code/emt-failed-revision`，不會反覆切換。修正後可推送新提交，或確認原因排除後刪除該標記並執行 `launchctl kickstart "gui/$(id -u)/tw.emt-sessions.delivery"`。手動維護前先停用 delivery，完成後再啟動。

## 手動維護

在開發機：

```bash
deploy/deploy.sh
```

依序做：本機型別檢查、lint、測試 → 上傳到伺服器的 `~/code/emt-sessions-next` → 在那裡 `npm ci` 與 `npm run build` → 成功才同步進正式目錄並重啟網站 → 健康檢查。建置失敗時正式站不受影響。資料庫、`logs/`、`backups/`、`.env` 不會被覆蓋；部署的版本記在伺服器的 `REVISION`。

`data/institutions.tsv` 有改時，部署後在伺服器跑 `npm run seed`（可重複執行；從檔案移除的來源網址不會自動刪除）。

資料表只會新增不會改動（`CREATE TABLE IF NOT EXISTS`）。日後若要改既有資料表的欄位，需要另外寫遷移。

## 第一次安裝

先在開發機跑一次 `deploy/deploy.sh` 把程式放上去（健康檢查會失敗，因為網站還沒常駐），再到伺服器：

```bash
cd ~/code/emt-sessions
nvm use 24   # 需要 Node 24.24.0 以上的 24.x 或 26.15.1 以上的 26.x
cp .env.example .env && chmod 600 .env   # 填入各項設定
mkdir -p logs
npm run seed           # 匯入 data/institutions.tsv
npm run collect        # 第一次收集
```

### 網站常駐與排程（launchd）

macOS 不允許透過 SSH 安裝 crontab，所以網站和排程都用 LaunchAgent。LaunchAgent 只在該使用者登入桌面時執行；開了 FileVault 的主機重開後，要有人在開機畫面輸入密碼登入（計畫內重開可用 `sudo fdesetup authrestart` 免輸入）。

`deploy/*.plist` 裡的路徑是佔位符，用安裝腳本填入這台機器的專案路徑、Node 與 cloudflared 位置後安裝（可重複執行）：

```bash
deploy/install-launchd.sh
curl -I http://127.0.0.1:3210/
```

| 工作 | 時間 | 記錄檔 |
|---|---|---|
| `web` | 常駐，當掉自動重啟 | `logs/web.log` |
| `tunnel` | 常駐（Cloudflare Tunnel） | `logs/tunnel.log` |
| `collect` | 每天 03:00（摘要信只在週一寄） | `logs/collect.log` |
| `remind` | 每天 09:00；寄送失敗會寄信通知 `ADMIN_EMAIL`，並清掉過期的未確認資料 | `logs/remind.log` |
| `backup` | 每天 04:00，保留 30 份；順便輪替記錄檔 | `logs/backup.log` |

手動跑一次：`launchctl kickstart gui/$(id -u)/tw.emt-sessions.collect`

記錄檔由每天的 `backup` 順便輪替：超過 5 MB 就複製成 `.log.1` 再清空。

### 對外公開（Cloudflare Tunnel）

`cloudflared tunnel login` 會開瀏覽器，要由 Cloudflare 帳號的擁有者本人授權。

```bash
cloudflared tunnel login
cloudflared tunnel create emt-sessions
cloudflared tunnel route dns emt-sessions emt.takalawang.dev
```

`~/.cloudflared/config.yml`：

```yaml
tunnel: emt-sessions
credentials-file: /Users/<使用者>/.cloudflared/<tunnel-id>.json
ingress:
  - hostname: emt.takalawang.dev
    service: http://127.0.0.1:3210
  - service: http_status:404
```

常駐由上面的 `tunnel` LaunchAgent 負責。`.env` 的 `SITE_URL` 要是正式網址。

cloudflared 用 Homebrew 安裝，不會自己更新（tunnel 紀錄出現 `is outdated` 時）。更新：

```bash
brew upgrade cloudflared && launchctl kickstart -k gui/$(id -u)/tw.emt-sessions.tunnel
```

### 寄信（Resend）

正式環境沒設 `RESEND_API_KEY` 時，訂閱頁顯示「即將開放」、不收任何資料。設定步驟：

1. 在 Resend 新增網域，依指示在 Cloudflare DNS 加 SPF、DKIM 記錄，等驗證通過。
2. 建 API key 填入 `RESEND_API_KEY`，`MAIL_FROM` 用已驗證網域的地址。
3. 重啟網站。

永久退信與垃圾信檢舉的地址由 Resend 自動加入封鎖名單（suppression list），之後寄給它們的信不會送出，不需要另外設定 webhook。

## 監控

- 外部監測：用免費的 uptime 服務定期打 `https://emt.takalawang.dev/api/health`；網站掛掉、資料庫讀不到、或收集超過 30 小時沒跑都會回 503。
- 寄給 `ADMIN_EMAIL` 的信：每週一收集摘要；當天告警（來源連續失敗 3 天、收集全部失敗、AI 一開始就無法使用）；收集停擺超過 30 小時由每天 09:00 的 remind 檢查（漏跑一次最晚隔天 09:00 通知）、備份失敗、提醒寄送失敗；寄信量到每日上限一半或碰到上限。
- `/admin` 的密碼請用 20 字以上的隨機字串（`openssl rand -base64 24`）；想再加一層可在 Cloudflare Access 保護 `/admin*`。

## 備份與還原

備份每天寫到 `BACKUP_DIR`（預設 `backups/`，和資料庫在同一顆硬碟）。請把 `BACKUP_DIR` 設到會同步到別處的資料夾（例如 iCloud Drive 或外接硬碟），硬碟壞掉才救得回來。

還原時先停掉所有會寫資料庫的工作：

```bash
for j in web collect remind backup; do launchctl bootout gui/$(id -u)/tw.emt-sessions.$j; done
cp backups/emt-YYYY-MM-DD.db data/emt.db && rm -f data/emt.db-wal data/emt.db-shm
for j in web collect remind backup; do launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/tw.emt-sessions.$j.plist; done
```
