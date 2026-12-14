#!/bin/sh
# 部署到正式機（在開發機執行）：本機檢查 → 上傳到暫存目錄 → 暫存目錄安裝與建置 → 成功才換上線並重啟 → 健康檢查。
# 建置失敗時正式站完全不受影響。上傳的是工作目錄裡 git 追蹤或未忽略的檔案（與 git ls-files -co 相同）。
# 用法：deploy/deploy.sh；主機用環境變數 DEPLOY_HOST，或寫在本機 .env 的 DEPLOY_HOST=（ssh 主機名稱）
set -eu
cd "$(dirname "$0")/.."
HOST=${DEPLOY_HOST:-$(sed -n 's/^DEPLOY_HOST=["'\'']*\([^"'\'']*\).*/\1/p' .env 2>/dev/null || true)}
[ -n "$HOST" ] || { echo '請設定 DEPLOY_HOST（環境變數或本機 .env）' >&2; exit 1; }

npm run typecheck
npm run lint
npm test

ssh "$HOST" 'rm -rf code/emt-sessions-next && mkdir -p code/emt-sessions-next'
git ls-files -co --exclude-standard -z | xargs -0 tar -cf - | ssh "$HOST" 'tar -xf - -C code/emt-sessions-next'
git describe --always --dirty | ssh "$HOST" 'cat > code/emt-sessions-next/REVISION'

ssh "$HOST" sh -eu <<'REMOTE'
# 用 nvm 的預設版本（Node 24 以上）
if [ -s "$HOME/.nvm/nvm.sh" ]; then set +eu; . "$HOME/.nvm/nvm.sh"; set -eu; fi
# 常駐程式用安裝時寫進 plist 的 node；和這次建置用的不同時先停，免得換上程式後網站起不來
if ! grep -q "<string>$(command -v node)</string>" "$HOME/Library/LaunchAgents/tw.emt-sessions.web.plist" 2>/dev/null; then
  echo "建置用的 node（$(command -v node)）和常駐程式的不同：請先在正式機跑 deploy/install-launchd.sh" >&2
  exit 1
fi
cd ~/code/emt-sessions-next
ln -s ../emt-sessions/.env .env
npm ci --no-audit --no-fund
npm run build
# 換上程式、依賴與建置結果；正式目錄裡的資料庫、紀錄、備份與 .env 不動
rsync -a --delete \
  --exclude /.env --exclude /.env.bak --exclude /backups/ --exclude /logs/ \
  --exclude '/data/*.db*' --exclude /data/outbox/ --exclude /data/tunnel.log \
  ./ ../emt-sessions/
launchctl kickstart -k "gui/$(id -u)/tw.emt-sessions.web"
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fs -o /dev/null http://127.0.0.1:3210/; then echo "部署完成：$(cat REVISION)"; exit 0; fi
  sleep 2
done
echo '健康檢查失敗，請看 logs/web.log' >&2
exit 1
REMOTE
