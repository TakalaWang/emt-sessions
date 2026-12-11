#!/bin/sh
# 部署到正式機（在開發機執行）：本機檢查 → 上傳到暫存目錄 → 暫存目錄安裝與建置 → 成功才換上線並重啟 → 健康檢查。
# 建置失敗時正式站完全不受影響。上傳的是工作目錄裡 git 追蹤或未忽略的檔案（與 git ls-files -co 相同）。
# 用法：deploy/deploy.sh；DEPLOY_HOST 可指定主機（預設 takala-server）
set -eu
HOST=${DEPLOY_HOST:-takala-server}
cd "$(dirname "$0")/.."

npm run typecheck
npm run lint
npm test

ssh "$HOST" 'rm -rf code/emt-sessions-next && mkdir -p code/emt-sessions-next'
git ls-files -co --exclude-standard -z | xargs -0 tar -cf - | ssh "$HOST" 'tar -xf - -C code/emt-sessions-next'
git describe --always --dirty | ssh "$HOST" 'cat > code/emt-sessions-next/REVISION'

ssh "$HOST" sh -eu <<'REMOTE'
export PATH=$HOME/.nvm/versions/node/v24.15.0/bin:$PATH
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
