#!/usr/bin/env bash
# Run only from trusted main. Never check out the candidate branch in this job.
set -euo pipefail
api="repos/$GITHUB_REPOSITORY"
branch=${BOT_BRANCH:?}
case "$branch" in
  release-please--branches--main--components--*) files='^([.]release-please-manifest[.]json|CHANGELOG[.]md|package(-lock)?[.]json)$' ;;
  *) exit 1 ;;
esac
# The PR API can still return the previous head immediately after an update.
for ((i=0; i<24; i++)); do
  pr=$(gh api "$api/pulls?base=main&state=open&head=$GITHUB_REPOSITORY_OWNER:$branch" |
    jq -c --arg repo "$GITHUB_REPOSITORY" 'select(length==1) | .[0] | select(.user.login=="github-actions[bot]" and .draft==false and .head.repo.full_name==$repo)')
  sha=$(jq -r '.head.sha // empty' <<<"$pr")
  if [[ $sha =~ ^[a-f0-9]{40}$ ]]; then
    parent=$(gh api "$api/commits/$sha" --jq '.parents[0].sha')
    if [[ $parent == "$GITHUB_SHA" ]]; then break; fi
  fi
  sleep 5
done
[[ -n $sha && ${parent:-} == "$GITHUB_SHA" ]]
number=$(jq -r .number <<<"$pr")
title=$(jq -r .title <<<"$pr")
gh api "$api/pulls/$number/files" --paginate --slurp |
  jq -e --arg pattern "$files" 'flatten | length>0 and all(.[]; (.filename|test($pattern)) and .status!="renamed")'
if [[ $branch == release-please--* ]]; then
  gh api "$api/commits/$sha" | jq -e '.author.login=="github-actions[bot]" and .commit.verification.verified'
  [[ $title =~ ^chore\(main\):\ release\ [0-9]+\.[0-9]+\.[0-9]+$ ]]
else
  [[ $sha == "$EXPECTED_SHA" ]]
fi

# Only the PR run counts toward branch protection. Never approve an unrelated fork or workflow.
for ((i=0; i<24; i++)); do
  id=$(gh api "$api/actions/workflows/ci.yml/runs?event=pull_request&head_sha=$sha" |
    jq -r --arg repo "$GITHUB_REPOSITORY" --arg branch "$branch" --argjson pr "$number" '
      [.workflow_runs[] | select(.actor.login=="github-actions[bot]" and
        .head_repository.full_name==$repo and .head_branch==$branch and
        any(.pull_requests[]; .number==$pr))][0].id // empty')
  if [[ $id =~ ^[0-9]+$ ]]; then break; fi
  sleep 5
done
[[ $id =~ ^[0-9]+$ ]]
for ((i=0; i<100; i++)); do
  status=$(gh api "$api/actions/runs/$id" --jq '.conclusion // "waiting"')
  case "$status" in
    action_required) gh api --method POST "$api/actions/runs/$id/approve" ;;
    waiting) ;;
    success) break ;;
    *) echo "CI $id: $status"; exit 1 ;;
  esac
  sleep 12
done
[[ $status == success ]]
gh api --method PUT "$api/pulls/$number/merge" -f sha="$sha" -f merge_method=squash \
  -f commit_title="$title (#$number)" -f commit_message='' | jq -e '.merged'
# A merge made with GITHUB_TOKEN does not trigger push workflows.
gh workflow run ci.yml --ref main
gh workflow run verify.yml --ref main
if [[ $branch == release-please--* ]]; then
  gh workflow run release.yml --ref main
fi
