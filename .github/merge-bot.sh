#!/usr/bin/env bash
# Run only from trusted main. Never check out the candidate branch in this job.
set -euo pipefail
api="repos/$GITHUB_REPOSITORY"
branch=${BOT_BRANCH:?}
case "$branch" in
  release-please--branches--main--components--*) files='^([.]release-please-manifest[.]json|CHANGELOG[.]md|package(-lock)?[.]json)$' ;;
  *) exit 1 ;;
esac
pr=$(gh api "$api/pulls?base=main&state=open&head=$GITHUB_REPOSITORY_OWNER:$branch" |
  jq -e --arg repo "$GITHUB_REPOSITORY" 'select(length==1) | .[0] | select(.user.login=="github-actions[bot]" and .draft==false and .head.repo.full_name==$repo)')
number=$(jq -r .number <<<"$pr")
sha=$(jq -r .head.sha <<<"$pr")
title=$(jq -r .title <<<"$pr")
gh api "$api/pulls/$number/files" --paginate --slurp |
  jq -e --arg pattern "$files" 'flatten | length>0 and all(.[]; (.filename|test($pattern)) and .status!="renamed")'
if [[ $branch == release-please--* ]]; then
  gh api "$api/commits/$sha" | jq -e '.author.login=="github-actions[bot]" and .commit.verification.verified'
  [[ $title =~ ^chore\(main\):\ release\ [0-9]+\.[0-9]+\.[0-9]+$ ]]
else
  [[ $sha == "$EXPECTED_SHA" ]]
fi

# GITHUB_TOKEN PR events require approval. Dispatch CI explicitly on the exact head.
since=$(date -u +%FT%TZ)
gh workflow run ci.yml --ref "$branch"
for ((i=0; i<100; i++)); do
  sleep 12
  status=$(gh api "$api/actions/workflows/ci.yml/runs?event=workflow_dispatch&head_sha=$sha&branch=$branch" |
    jq -r --arg since "$since" '[.workflow_runs[]|select(.created_at >= $since)][0].conclusion // "waiting"')
  case "$status" in
    waiting) continue ;;
    success) break ;;
    *) echo "CI: $status"; exit 1 ;;
  esac
done
[[ $status == success ]]
gh api --method PUT "$api/pulls/$number/merge" -f sha="$sha" -f merge_method=squash \
  -f commit_title="$title (#$number)" -f commit_message='' | jq -e '.merged'
# A merge made with GITHUB_TOKEN does not trigger push workflows.
gh workflow run ci.yml --ref main
if [[ $branch == release-please--* ]]; then
  gh workflow run release.yml --ref main
fi
