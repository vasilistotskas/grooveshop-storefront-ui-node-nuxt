import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { REPO } from '../../helpers/sourceText'

/**
 * `.github/scripts/tested_in_pr.sh` decides whether a push to main skips the
 * gates because a green pull request run already tested its tree. It is run
 * with a stub `gh` that answers each API read the script makes, so a failed
 * read (an HTTP 502) can be told apart from a read of two different trees.
 */
const SCRIPT = resolve(REPO, '.github/scripts/tested_in_pr.sh')

const SHA = 'a'.repeat(40)
const BEFORE = 'b'.repeat(40)
const HEAD = 'c'.repeat(40)
const TREE = 'd'.repeat(40)
const OTHER_TREE = 'e'.repeat(40)
const RUN_ID = '4242'

/** What the stub answers to a tree read: its text, or a failure like gh's on HTTP 502. */
type Read = { tree: string } | 'http-502'

// The stub follows `gh api <path> --jq <filter>` and prints what the
// filter would have selected. The commit reads (a tree) are the only ones
// that vary; the rest is a pull request whose head contains the previous
// tip and whose workflow run succeeded.
const GH_STUB = `#!/usr/bin/env bash
answer() {
  if [[ $1 == http-502 ]]; then
    echo "gh: HTTP 502" >&2
    exit 1
  fi
  echo "$1"
}
case "$2" in
  repos/*/commits/${SHA}/pulls) echo "${HEAD}" ;;
  repos/*/compare/*) echo "ahead" ;;
  repos/*/commits/${SHA}) answer "$MERGED_READ" ;;
  repos/*/commits/${HEAD}) answer "$HEAD_READ" ;;
  repos/*/actions/runs*) echo "${RUN_ID} https://github.test/runs/${RUN_ID}" ;;
  *) echo "unexpected gh call: $*" >&2; exit 2 ;;
esac
`

const text = (read: Read) => (read === 'http-502' ? 'http-502' : read.tree)

let stubDir: string

beforeEach(() => {
  stubDir = mkdtempSync(join(tmpdir(), 'tested-in-pr-'))
  writeFileSync(join(stubDir, 'gh'), GH_STUB)
  chmodSync(join(stubDir, 'gh'), 0o755)
})

afterEach(() => {
  rmSync(stubDir, { recursive: true, force: true })
})

function run(merged: Read, head: Read) {
  const result = spawnSync('bash', [SCRIPT, SHA, BEFORE], {
    encoding: 'utf8',
    env: {
      PATH: `${stubDir}:${process.env.PATH}`,
      GITHUB_REPOSITORY: 'owner/repo',
      GITHUB_WORKFLOW_REF: 'owner/repo/.github/workflows/ci.yml@refs/heads/main',
      MERGED_READ: text(merged),
      HEAD_READ: text(head),
    },
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

describe('tested_in_pr.sh', () => {
  it('says tested for two equal trees and names the run', () => {
    const result = run({ tree: TREE }, { tree: TREE })

    expect(result.status).toBe(0)
    expect(result.stdout).toBe(`run-id=${RUN_ID}\ntested=true\n`)
  })

  it('says not tested for two different trees', () => {
    const result = run({ tree: TREE }, { tree: OTHER_TREE })

    expect(result.status).toBe(0)
    expect(result.stdout).toBe('tested=false\n')
  })

  it('fails when both tree reads fail, instead of comparing two empty answers equal', () => {
    const result = run('http-502', 'http-502')

    expect(result.status).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toBe('gh: HTTP 502\n')
  })

  it('fails when only the merged commit read fails', () => {
    const result = run('http-502', { tree: TREE })

    expect(result.status).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toBe('gh: HTTP 502\n')
  })

  it('fails when only the head read fails', () => {
    const result = run({ tree: TREE }, 'http-502')

    expect(result.status).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toBe('gh: HTTP 502\n')
  })

  it('fails when both answers are equal but not an object id', () => {
    const result = run({ tree: 'null' }, { tree: 'null' })

    expect(result.status).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toBe(`cannot read the trees of ${SHA} and ${HEAD}\n`)
  })
})
