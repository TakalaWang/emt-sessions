#!/bin/bash
# launchd runs only one instance of this job at a time.
set -euo pipefail
cd "$HOME/code/emt-sessions"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
if [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  set +eu
  # shellcheck disable=SC1091
  source "$HOME/.nvm/nvm.sh"
  set -eu
fi
grep -Fq "<string>$(command -v node)</string>" "$HOME/Library/LaunchAgents/tw.emt-sessions.web.plist"
api=https://api.github.com/repos/TakalaWang/emt-sessions
sha=$(curl -fsS --max-time 30 "$api/actions/workflows/ci.yml/runs?branch=main&per_page=5" |
  node -e 'const runs = JSON.parse(require("node:fs").readFileSync(0)).workflow_runs
    const run = runs.find(r => ["push","workflow_dispatch"].includes(r.event) &&
      r.head_repository?.full_name === "TakalaWang/emt-sessions" && r.head_branch === "main")
    if (run?.conclusion === "success") console.log(run.head_sha)')
[[ $sha =~ ^[a-f0-9]{40}$ ]] || exit 0
[[ $sha != "$(cat REVISION)" && $sha != "$(cat ../emt-failed-revision 2>/dev/null || true)" ]] || exit 0
latest() {
  curl -fsS --max-time 30 "$api/commits/main" | node -p 'JSON.parse(require("node:fs").readFileSync(0)).sha'
}
[[ $(latest) == "$sha" ]] || exit 0
stage=$(mktemp -d "$HOME/code/emt-stage.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
cd "$stage"
curl -fsSL --retry 2 --max-time 120 "https://codeload.github.com/TakalaWang/emt-sessions/tar.gz/$sha" |
  tar -xz -f - --strip-components=1
echo "$sha" > REVISION
npm ci --no-audit --no-fund
npm run build
[[ $(latest) == "$sha" ]] || exit 0
bash deploy/activate.sh
