#!/usr/bin/env bash
# Prints ``tested=true`` when CI already passed on exactly the code a push
# to main carries, else ``tested=false``; the reason goes to stderr.
#
#   tested_in_pr.sh <pushed sha> <previous main tip>
#
# A squash merge commits the PR's tree onto the previous tip of main. When
# the PR head already contained that tip, the merged tree equals the head's
# tree, and the PR's run tested that very tree: its merge ref (base + head)
# is the head itself, since main only moves forward and the base it saw is
# an ancestor of the previous tip. So the push is already tested when all
# of these hold:
#   1. the sha is the merge commit of a merged PR;
#   2. the previous tip is an ancestor of (or equal to) the PR head;
#   3. the sha and the PR head have the same tree;
#   4. this workflow succeeded on a pull_request run for the PR head.
# Anything else (a branch behind main, a direct push, a dispatch) is
# "not tested", and the workflow runs in full.
#
# Needs GH_TOKEN with contents, pull-requests and actions read, plus the
# runner's GITHUB_REPOSITORY and GITHUB_WORKFLOW_REF
# (owner/repo/.github/workflows/<file>.yml@<ref>).
set -euo pipefail

sha=$1
before=$2
workflow_path=${GITHUB_WORKFLOW_REF#"$GITHUB_REPOSITORY"/}
workflow_path=${workflow_path%%@*}

untested() {
  echo "not tested: $1" >&2
  echo "tested=false"
  exit 0
}

[[ $before =~ ^[0-9a-f]{40}$ && $before != 0000000000000000000000000000000000000000 ]] \
  || untested "no previous tip of main"

head=$(gh api "repos/$GITHUB_REPOSITORY/commits/$sha/pulls" \
  --jq ".[] | select(.merge_commit_sha == \"$sha\") | .head.sha")
[[ -n $head ]] || untested "$sha is no PR's merge commit"

status=$(gh api "repos/$GITHUB_REPOSITORY/compare/$before...$head" --jq .status)
[[ $status == ahead || $status == identical ]] \
  || untested "PR head $head is $status of the previous tip $before"

# Each tree is read on a line of its own: ``set -e`` does not stop a failed
# read inside ``[[ ]]``, so two failed reads (both empty) compared equal and
# the tests were skipped. A read that fails stops the script here, and an
# answer that is not a full object id is refused, so only two real trees are
# ever compared.
tree() { gh api "repos/$GITHUB_REPOSITORY/commits/$1" --jq .commit.tree.sha; }
merged_tree=$(tree "$sha")
head_tree=$(tree "$head")
[[ $merged_tree =~ ^[0-9a-f]{40}$ && $head_tree =~ ^[0-9a-f]{40}$ ]] \
  || { echo "cannot read the trees of $sha and $head" >&2; exit 1; }
[[ $merged_tree == "$head_tree" ]] \
  || untested "the merged tree differs from PR head $head"

found=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs?head_sha=$head&event=pull_request&status=success" \
  --jq "[.workflow_runs[] | select((.path | split(\"@\")[0]) == \"$workflow_path\")][0] // empty | \"\\(.id) \\(.html_url)\"")
[[ -n $found ]] || untested "no successful $workflow_path run for PR head $head"
run_id=${found%% *}
run=${found#* }

echo "tested in $run (PR head $head, same tree)" >&2
# The run whose results stand for this push (its coverage feeds the badge).
echo "run-id=$run_id"
echo "tested=true"
