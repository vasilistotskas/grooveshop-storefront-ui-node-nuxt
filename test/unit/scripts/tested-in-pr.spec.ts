import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import YAML from 'yaml'
import { REPO } from '../../helpers/sourceText'

/**
 * `.github/scripts/tested_in_pr.sh` decides whether a push to main skips the
 * gates and releases, because a green pull request run tested the same tree,
 * so each way it can be wrong is a case here. It runs against a stub `gh`
 * that applies the script's own `--jq` filters, with the real `jq`, to
 * answers shaped like the API's. The stub refuses any other call, an artifact
 * read among them.
 */
const SCRIPT = resolve(REPO, '.github/scripts/tested_in_pr.sh')

interface Step { name?: string, if?: string, run?: string }
interface Job { name: string, needs?: string | string[], steps: Step[] }

const JOBS: Record<string, Job> = YAML.parse(
  readFileSync(resolve(REPO, '.github/workflows/ci.yml'), 'utf8'),
).jobs
const RECORDING_JOB = JOBS['tested-in-pr']!

const SHA = 'a'.repeat(40)
const BEFORE = 'b'.repeat(40)
const HEAD = 'c'.repeat(40)
const MERGE = 'd'.repeat(40)
const OLDER = 'e'.repeat(40)
const TREE = 'f'.repeat(40)
const CI_TREE = '1'.repeat(40)
const OTHER = '2'.repeat(40)

const GH_STUB = `#!/usr/bin/env bash
[[ $1 == api ]] || exit 2
shift
paginate=
while (($#)); do
  case $1 in
    --paginate) paginate=1 ;;
    --jq) filter=$2; shift ;;
    *) path=$1 ;;
  esac
  shift
done
repo=repos/owner/repo
case $path in
  "$repo/commits/${SHA}/pulls") name=pulls ;;
  "$repo/git/trees/${SHA}") name=pushedListing ;;
  "$repo/git/trees/${BEFORE}") name=beforeListing ;;
  "$repo/actions/runs?head_sha=${HEAD}&event=pull_request&per_page=100")
    name=runs ;;
  "$repo/actions/runs/4242/jobs?filter=latest&per_page=100")
    [[ $paginate ]] || { echo "the jobs read is not paginated" >&2; exit 2; }
    name=jobs ;;
  "$repo/git/commits/${MERGE}") name=merge ;;
  "$repo/git/commits/${SHA}") name=pushed ;;
  *) echo "unexpected gh call: $path" >&2; exit 2 ;;
esac
[[ $FAIL != "$name" ]] || { echo "gh: HTTP 502" >&2; exit 1; }
jq -r "$filter" "$FIXTURES/$name.json"
`

function runEntry(changes: Record<string, unknown> = {}) {
  return {
    id: 4242,
    html_url: 'https://github.test/runs/4242',
    path: '.github/workflows/ci.yml',
    head_sha: HEAD,
    status: 'completed',
    conclusion: 'success' as string | null,
    run_attempt: 1,
    head_repository: { full_name: 'owner/repo' } as { full_name: string } | null,
    created_at: '2026-01-02T00:00:00Z',
    ...changes,
  }
}

/**
 * A push whose test merge was tested by a green run. Job and step names come
 * from ci.yml, so renaming the step the script reads, or its job, fails here.
 */
function answers() {
  const jobs = Object.values(JOBS).map(job => ({
    name: job.name,
    conclusion: 'success',
    steps: [] as { name: string, conclusion: string }[],
  }))
  jobs.find(job => job.name === RECORDING_JOB.name)!.steps = [{
    name: RECORDING_JOB.steps[0]!.name!.replace('${{ github.sha }}', MERGE),
    conclusion: 'success',
  }]
  const listing = () => ({ tree: [{ path: '.github', sha: CI_TREE }] })
  return {
    pulls: [{ merge_commit_sha: SHA, head: { sha: HEAD } }],
    pushedListing: listing(),
    beforeListing: listing(),
    runs: { workflow_runs: [runEntry()] },
    jobs: { jobs },
    merge: { tree: { sha: TREE as string | null }, parents: [{ sha: BEFORE }, { sha: HEAD }] },
    pushed: { tree: { sha: TREE as string | null } },
  }
}

type Answers = ReturnType<typeof answers>

let stubDir: string

beforeEach(() => {
  stubDir = mkdtempSync(join(tmpdir(), 'tested-in-pr-'))
  writeFileSync(join(stubDir, 'gh'), GH_STUB)
  chmodSync(join(stubDir, 'gh'), 0o755)
})

afterEach(() => {
  rmSync(stubDir, { recursive: true, force: true })
})

function certify(given: Answers, { fail = '', before = BEFORE } = {}) {
  for (const [name, answer] of Object.entries(given)) {
    writeFileSync(join(stubDir, `${name}.json`), JSON.stringify(answer))
  }
  const result = spawnSync('bash', [SCRIPT, SHA, before], {
    encoding: 'utf8',
    env: {
      PATH: `${stubDir}:${process.env.PATH}`,
      GITHUB_REPOSITORY: 'owner/repo',
      GITHUB_WORKFLOW_REF: 'owner/repo/.github/workflows/ci.yml@refs/heads/main',
      SHA,
      BEFORE: before,
      HEAD,
      MERGE,
      FIXTURES: stubDir,
      FAIL: fail,
    },
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

const job = (given: Answers, name: string) => given.jobs.jobs.find(entry => entry.name === name)!
const mergeStep = (given: Answers) => job(given, RECORDING_JOB.name).steps[0]!
const runs = (...entries: ReturnType<typeof runEntry>[]) => (given: Answers) => {
  given.runs.workflow_runs = entries
}

const NOT_TESTED: [string, (given: Answers) => void, string][] = [
  ['the sha is no PR\'s merge commit', (a) => { a.pulls = [] }, 'is not the merge commit of one PR'],
  [
    'a PR only contains the sha',
    (a) => { a.pulls[0]!.merge_commit_sha = OTHER },
    'is not the merge commit of one PR',
  ],
  [
    'two PRs name the sha',
    (a) => { a.pulls.push({ merge_commit_sha: SHA, head: { sha: OTHER } }) },
    'is not the merge commit of one PR',
  ],
  ['the push changes .github', (a) => { a.pushedListing.tree[0]!.sha = OTHER }, 'changes .github/'],
  ['the head has no run', runs(), 'no .github/workflows/ci.yml run'],
  [
    'only another workflow ran',
    runs(runEntry({ path: '.github/workflows/other.yml' })),
    'no .github/workflows/ci.yml run',
  ],
  ['the run is another head\'s', runs(runEntry({ head_sha: OTHER })), 'no .github/workflows/ci.yml run'],
  [
    'a newer run of the head failed',
    runs(runEntry({ id: 4243, conclusion: 'failure', created_at: '2026-01-03T00:00:00Z' }), runEntry()),
    'is completed (failure)',
  ],
  [
    'a newer run of the head failed, listed last',
    runs(runEntry(), runEntry({ id: 4243, conclusion: 'failure', created_at: '2026-01-03T00:00:00Z' })),
    'is completed (failure)',
  ],
  [
    'the run is still going',
    runs(runEntry({ status: 'in_progress', conclusion: null })),
    'is in_progress (null)',
  ],
  ['the run was re-run', runs(runEntry({ run_attempt: 2 })), 'was re-run (attempt 2)'],
  [
    'the run is a fork\'s',
    runs(runEntry({ head_repository: { full_name: 'fork/repo' } })),
    'is from another repository (fork/repo)',
  ],
  [
    'the fork is deleted',
    runs(runEntry({ head_repository: null })),
    'is from another repository (null)',
  ],
  [
    'a test job was skipped',
    (a) => { job(a, 'Typecheck & Lint').conclusion = 'skipped' },
    'did not run Typecheck & Lint to success',
  ],
  [
    'a test job is missing',
    (a) => { a.jobs.jobs.splice(a.jobs.jobs.indexOf(job(a, 'Build')), 1) },
    'did not run Build to success',
  ],
  [
    'the run predates the step',
    (a) => { job(a, RECORDING_JOB.name).steps = [] },
    'does not name its test merge',
  ],
  [
    'the step did not succeed',
    (a) => { mergeStep(a).conclusion = 'skipped' },
    'does not name its test merge',
  ],
  [
    'the step names no commit',
    (a) => { mergeStep(a).name = 'Test merge ${{ github.sha }}' },
    'does not name its test merge',
  ],
  [
    'another job carries the step',
    (a) => {
      job(a, 'Typecheck & Lint').steps = job(a, RECORDING_JOB.name).steps
      job(a, RECORDING_JOB.name).steps = []
    },
    'does not name its test merge',
  ],
  [
    'two merges are named',
    (a) => { job(a, RECORDING_JOB.name).steps.push({ name: `Test merge ${OTHER}`, conclusion: 'success' }) },
    'does not name its test merge',
  ],
  [
    'the merge was into an older base',
    (a) => { a.merge.parents = [{ sha: OLDER }, { sha: HEAD }] },
    'not the previous tip',
  ],
  [
    'the merge is of another head',
    (a) => { a.merge.parents = [{ sha: BEFORE }, { sha: OTHER }] },
    'is not a test merge of PR head',
  ],
  ['the commit is no merge', (a) => { a.merge.parents = [{ sha: BEFORE }] }, 'is not a test merge of PR head'],
  [
    'the merge has three parents',
    (a) => { a.merge.parents.push({ sha: OTHER }) },
    'is not a test merge of PR head',
  ],
  [
    'the pushed tree differs',
    (a) => { a.pushed.tree.sha = OTHER },
    'the merged tree differs from the tested merge',
  ],
]

describe('tested_in_pr.sh', () => {
  it('records the test merge in the first step of its job, on pull requests only', () => {
    expect(RECORDING_JOB.steps[0]).toEqual({
      name: 'Test merge ${{ github.sha }}',
      if: 'github.event_name == \'pull_request\'',
      run: 'true',
    })
  })

  it('requires every job release waits for', () => {
    const declared = /^REQUIRED_JOBS=\((.*)\)$/m.exec(readFileSync(SCRIPT, 'utf8'))![1]!
    const required = [...declared.matchAll(/'([^']+)'/g)].map(match => match[1])
    const needed = [JOBS.release!.needs!].flat().filter(id => id !== 'tested-in-pr')

    expect(required.sort()).toEqual(needed.map(id => JOBS[id]!.name).sort())
  })

  it('says tested for a tested merge with the pushed tree and names the run', () => {
    const result = certify(answers())

    expect(result.status).toBe(0)
    expect(result.stdout).toBe('run-id=4242\ntested=true\n')
  })

  it.each(NOT_TESTED)('says not tested when %s', (_case, change, reason) => {
    const given = answers()
    change(given)

    const result = certify(given)

    expect(result.status).toBe(0)
    expect(result.stdout).toBe('tested=false\n')
    expect(result.stderr).toContain(reason)
  })

  it.each(['', '0'.repeat(40)])('says not tested without a previous tip (%j)', (before) => {
    const result = certify(answers(), { before })

    expect(result.stdout).toBe('tested=false\n')
    expect(result.stderr).toContain('no previous tip of main')
  })

  // No output leaves `tested` unset, which runs everything.
  it.each(['pulls', 'pushedListing', 'beforeListing', 'runs', 'jobs', 'merge', 'pushed'])(
    'says nothing when the %s read fails',
    (fail) => {
      const result = certify(answers(), { fail })

      expect(result.status).not.toBe(0)
      expect(result.stdout).toBe('')
    },
  )

  it.each<[string, (given: Answers) => void]>([
    ['.github folders', (a) => {
      a.pushedListing.tree = []
      a.beforeListing.tree = []
    }],
    ['trees', (a) => {
      a.merge.tree.sha = null
      a.pushed.tree.sha = null
    }],
  ])('does not call two missing %s equal', (_case, change) => {
    const given = answers()
    change(given)

    const result = certify(given)

    expect(result.status).not.toBe(0)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain('cannot read ')
  })
})
