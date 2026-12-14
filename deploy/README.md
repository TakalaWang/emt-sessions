# 部署到 takala-server（macOS）

takala-server 是 Tailscale 上的 macOS 主機（時區須為 Asia/Taipei）。專案放在 `~/code/emt-sessions`，Node 用 nvm 的 `v24.15.0`，網站聽 `127.0.0.1:3210`，對外經 Cloudflare Tunnel 到 `https://emt.takalawang.dev`。路徑或 Node 版本不同時，改 `deploy/*.plist` 與 `deploy/deploy.sh`。

## 平常更新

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
export PATH=$HOME/.nvm/versions/node/v24.15.0/bin:$PATH   # 需要 Node 24 以上
cp .env.example .env && chmod 600 .env   # 填入各項設定
mkdir -p logs
npm run seed           # 匯入 data/institutions.tsv
npm run collect        # 第一次收集
```

### 網站常駐與排程（launchd）

macOS 不允許透過 SSH 安裝 crontab，所以網站和排程都用 LaunchAgent。LaunchAgent 只在該使用者登入桌面時執行，主機重開後要確定有自動登入。

```bash
cp deploy/tw.emt-sessions.*.plist ~/Library/LaunchAgents/
for j in web collect remind backup tunnel; do
  launchctl bootout gui/$(id -u)/tw.emt-sessions.$j 2>/dev/null && sleep 2   # bootout 是非同步，馬上 bootstrap 會失敗
  launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/tw.emt-sessions.$j.plist
done
curl -I http://127.0.0.1:3210/
```

| 工作 | 時間 | 記錄檔 |
|---|---|---|
| `web` | 常駐，當掉自動重啟 | `logs/web.log` |
| `tunnel` | 常駐（Cloudflare Tunnel） | `logs/tunnel.log` |
| `collect` | 每天 03:00（摘要信只在週一寄） | `logs/collect.log` |
| `remind` | 每天 09:00；寄送失敗會寄信通知 `ADMIN_EMAIL`，並清掉過期的未確認資料 | `logs/remind.log` |
| `backup` | 每天 04:00，保留 30 份 | `logs/backup.log` |

手動跑一次：`launchctl kickstart gui/$(id -u)/tw.emt-sessions.collect`

記錄檔不會自動輪替。要輪替的話，用 macOS 內建的 newsyslog：在 `/etc/newsyslog.d/emt-sessions.conf` 寫一行 `/Users/takala/code/emt-sessions/logs/*.log takala:staff 644 7 5120 * GJ`（超過 5 MB 輪替，保留 7 份）。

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
credentials-file: /Users/takala/.cloudflared/<tunnel-id>.json
ingress:
  - hostname: emt.takalawang.dev
    service: http://127.0.0.1:3210
  - service: http_status:404
```

常駐由上面的 `tunnel` LaunchAgent 負責。`.env` 的 `SITE_URL` 要是正式網址。

### 寄信（Resend）

正式環境沒設 `RESEND_API_KEY` 時，訂閱頁顯示「即將開放」、不收任何資料。設定步驟：

1. 在 Resend 新增網域，依指示在 Cloudflare DNS 加 SPF、DKIM 記錄，等驗證通過。
2. 建 API key 填入 `RESEND_API_KEY`，`MAIL_FROM` 用已驗證網域的地址。
3. 新增 webhook：網址 `https://<網域>/api/email-events`，勾選 `email.bounced` 與 `email.complained`，把簽章金鑰填入 `RESEND_WEBHOOK_SECRET`。
4. 重啟網站。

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
