#!/bin/bash
# Run from the staged build. Keep runtime state outside both rsync operations.
set -euo pipefail
live="$HOME/code/emt-sessions"
backup="$HOME/code/emt-sessions-previous"
target="gui/$(id -u)/tw.emt-sessions.web"
sha=$(cat REVISION)
[[ $sha =~ ^[a-f0-9]{40}$ && -f .next/BUILD_ID && -f "$live/.env" ]]
copy_build() {
  rsync -a --delete --exclude '/.env*' --exclude /backups/ --exclude /logs/ \
    --exclude '/data/*.db*' --exclude /data/outbox/ --exclude /data/tunnel.log "$1/" "$2/"
}
restart() {
  launchctl kickstart -k "$target" || return 1
  for ((i=0;i<15;i++)); do
    if curl --max-time 5 -fs -o /dev/null http://127.0.0.1:3210/; then return 0; fi
    sleep 2
  done
  return 1
}
verify() {
  for ((i=0;i<6;i++)); do
    if [[ $(curl -fs --max-time 10 https://emt.takalawang.dev/api/revision) == "$sha" ]] &&
      curl -fs --max-time 10 -o /dev/null https://emt.takalawang.dev/; then return 0; fi
    sleep 5
  done
  return 1
}
copy_build "$live" "$backup"
if copy_build "$PWD" "$live" && restart && verify; then
  echo "部署完成 $sha"
else
  echo "$sha" > "$HOME/code/emt-failed-revision"
  copy_build "$backup" "$live"
  restart
  echo "已還原 $(cat "$live/REVISION")" >&2
  exit 1
fi
