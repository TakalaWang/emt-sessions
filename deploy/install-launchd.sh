#!/bin/sh
# 在正式機的專案目錄執行：把 deploy/*.plist 裡的 __PROJECT__、__NODE__、__CLOUDFLARED__ 換成這台機器的路徑，
# 裝進 ~/Library/LaunchAgents 並（重新）啟用網站、排程與 tunnel。可重複執行。
# 只想看產生結果不安裝：OUT=/tmp/plists deploy/install-launchd.sh
set -eu
cd "$(dirname "$0")/.."
if [ -s "$HOME/.nvm/nvm.sh" ]; then set +eu; . "$HOME/.nvm/nvm.sh"; set -eu; fi
NODE=$(command -v node)
CLOUDFLARED=$(command -v cloudflared || echo /opt/homebrew/bin/cloudflared)
AGENTS=$HOME/Library/LaunchAgents
OUT=${OUT:-$AGENTS}
mkdir -p "$OUT" logs
for f in deploy/tw.emt-sessions.*.plist; do
  sed -e "s|__PROJECT__|$PWD|g" -e "s|__NODE__|$NODE|g" -e "s|__CLOUDFLARED__|$CLOUDFLARED|g" "$f" > "$OUT/$(basename "$f")"
done
echo "已產生到 $OUT（node：$NODE）"
[ "$OUT" = "$AGENTS" ] || exit 0
for j in web collect remind backup tunnel delivery; do
  launchctl bootout "gui/$(id -u)/tw.emt-sessions.$j" 2>/dev/null && sleep 2 # bootout 是非同步，馬上 bootstrap 會失敗
  launchctl bootstrap "gui/$(id -u)" "$AGENTS/tw.emt-sessions.$j.plist"
done
echo '已啟用；檢查：launchctl list | grep emt-sessions'
