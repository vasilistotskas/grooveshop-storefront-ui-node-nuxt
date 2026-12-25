#!/usr/bin/env bash
# Prints ``tested=true`` when CI already passed on exactly the code a push
# to main carries, with ``run-id=`` naming that pull request run, else
# ``tested=false``; the reason goes to stderr.
#
#   tested_in_pr.sh <pushed sha> <previous main tip>
#
# A pull_request run does not test the PR's head: it tests GitHub's test
# merge of the head into the base, the commit in ``github.sha``. That
# commit's tree is compared with the pushed one, so a branch behind main is
# "already tested" when its test merge held everything main has. The run
# names the commit itself: the first step of its ``Already tested in its PR``
# job is called ``Test merge <github.sha>`` (ci.yml). Actions writes that
# name before any step runs, so nothing in the pull request chooses it
# unless the workflow changes, which (2) refuses for the merged PR. Someone
# with write access could still have another run of the same head name a
# commit, from a second PR into a branch whose workflow they edited; a
# fork cannot. No artifact is read:
# whatever runs in a pull request can write one. Nor is
# ``refs/pull/N/merge``: GitHub rebuilds and deletes it.
#
# The push is already tested when all of these hold:
#   1. the sha is the merge commit of one merged PR;
#   2. the pushed commit changes nothing under ``.github/``: the PR's run
#      used the workflow of its own test merge;
#   3. the NEWEST pull_request run of this workflow for the PR head, from
#      this repository (not a fork), succeeded on its first attempt;
#   4. each job that tests code succeeded in it;
#   5. it names one test merge commit, of the previous tip of main (its
#      first parent) and the PR head (its second);
#   6. that commit and the pushed one have the same tree.
# Anything else is "not tested", and the workflow runs in full. So does an
# answer that is missing or is not what it should be: a failed API read, or
# one that is not an object id, ends the script with an error and no output.
#
# Needs GH_TOKEN with contents, pull-requests and actions read, plus the
# runner's GITHUB_REPOSITORY and GITHUB_WORKFLOW_REF
# (owner/repo/.github/workflows/<file>.yml@<ref>).
set -euo pipefail

sha=$1
before=$2
workflow_path=${GITHUB_WORKFLOW_REF#"$GITHUB_REPOSITORY"/}
workflow_path=${workflow_path%%@*}
oid='^[0-9a-f]{40}$'

untested() {
  echo "not tested: $1" >&2
  echo "tested=false"
  exit 0
}

# An answer that should name an object and does not. Two empty (or two
# "null") answers must never compare equal and certify a push.
unreadable() {
  echo "cannot read $1" >&2
  exit 1
}

[[ $before =~ $oid && $before != 0000000000000000000000000000000000000000 ]] \
  || untested "no previous tip of main"

head=$(gh api "repos/$GITHUB_REPOSITORY/commits/$sha/pulls" \
  --jq ".[] | select(.merge_commit_sha == \"$sha\") | .head.sha")
[[ $head =~ $oid ]] || untested "$sha is not the merge commit of one PR"

# Each read is assigned on a line of its own, so a failed one stops the
# script (``set -e``): inside ``[[ $(a) == $(b) ]]`` a failure is not seen.
dot_github() {
  gh api "repos/$GITHUB_REPOSITORY/git/trees/$1" \
    --jq '.tree[] | select(.path == ".github") | .sha'
}
pushed_ci=$(dot_github "$sha")
before_ci=$(dot_github "$before")
[[ $pushed_ci =~ $oid && $before_ci =~ $oid ]] \
  || unreadable "the .github trees of $sha and $before"
[[ $pushed_ci == "$before_ci" ]] || untested "$sha changes .github/"

# The newest run of any outcome, so that an older green one does not stand
# for a head whose later run failed, was cancelled or is still running.
# Picked by its creation time, not by the order the API lists runs in.
run=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs?head_sha=$head&event=pull_request&per_page=100" \
  --jq "[.workflow_runs[] | select((.path | split(\"@\")[0]) == \"$workflow_path\" and .head_sha == \"$head\")] | sort_by(.created_at) | last | select(. != null) | \"\(.id) \(.html_url) \(.status) \(.conclusion) \(.run_attempt) \(.head_repository.full_name)\"")
[[ -n $run ]] || untested "no $workflow_path run for PR head $head"
read -r run_id run_url status conclusion attempt source <<<"$run"
[[ $status == completed && $conclusion == success ]] \
  || untested "the newest run $run_url is $status ($conclusion)"
[[ $attempt == 1 ]] || untested "run $run_url was re-run (attempt $attempt)"
[[ $source == "$GITHUB_REPOSITORY" ]] \
  || untested "run $run_url is from another repository ($source)"

# A green run is not enough: a job it skipped tested nothing.
#
# ``REQUIRED_JOBS`` is the names of the jobs ``release`` needs that test code;
# test/unit/scripts/tested-in-pr.spec.ts fails when it differs from ci.yml.
# ``Unit & Nuxt Tests`` and ``Browser tests`` fail unless every shard of theirs passed.
REQUIRED_JOBS=('Security Scan (Trivy)' 'Typecheck & Lint' 'Unit & Nuxt Tests' 'E2E Regression Tests' 'Build' 'Browser tests' 'OpenAPI Schema Freshness')

# One ``job<TAB>name<TAB>conclusion`` line per job, and ``merge<TAB>sha`` for
# the step that names the test merge.
jobs=$(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/runs/$run_id/jobs?filter=latest&per_page=100" \
  --jq '.jobs[] | "job\t\(.name)\t\(.conclusion)", (select(.name == "Already tested in its PR") | .steps[] | select(.conclusion == "success") | .name | select(test("^Test merge [0-9a-f]{40}$")) | "merge\t\(ltrimstr("Test merge "))")')
for job in "${REQUIRED_JOBS[@]}"; do
  grep -qxF "job"$'\t'"$job"$'\t'"success" <<<"$jobs" \
    || untested "run $run_url did not run $job to success"
done
merge=$(sed -n 's/^merge\t//p' <<<"$jobs")
[[ $merge =~ $oid ]] || untested "run $run_url does not name its test merge"

merged=$(gh api "repos/$GITHUB_REPOSITORY/git/commits/$merge" \
  --jq '"\(.tree.sha) \([.parents[].sha] | join(" "))"')
read -r tested_tree first second more <<<"$merged"
[[ $second == "$head" && -z $more ]] \
  || untested "$merge is not a test merge of PR head $head"
[[ $first == "$before" ]] \
  || untested "$merge merged PR head $head into $first, not the previous tip $before"
pushed_tree=$(gh api "repos/$GITHUB_REPOSITORY/git/commits/$sha" --jq .tree.sha)
[[ $tested_tree =~ $oid && $pushed_tree =~ $oid ]] \
  || unreadable "the trees of $merge and $sha"
[[ $tested_tree == "$pushed_tree" ]] \
  || untested "the merged tree differs from the tested merge $merge"

echo "tested in $run_url (PR head $head, test merge $merge, same tree)" >&2
# The run whose results stand for this push (its coverage feeds the badge).
echo "run-id=$run_id"
echo "tested=true"
