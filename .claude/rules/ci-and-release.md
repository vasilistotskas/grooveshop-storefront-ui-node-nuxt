---
paths:
  - ".github/**"
  - "docker/**"
---

# CI, Docker and releases

Loads when you touch `.github/` or `docker/`. It describes the workflows, the image and the release. Versions are
not written here: `ci.yml`, `docker/Dockerfile` and `packageManager` in `package.json` are the source of truth.

## Workflows

| Workflow | Runs | What it does |
|---|---|---|
| `ci.yml` | Pull requests and pushes to `main`, dispatch | Scans, tests, builds and releases |
| `api-contract.yml` | Pull requests | Fails a schema that requires what live Django does not serve (`AGENTS.md`, "The API contract check") |
| `whats-new.yml` | Pull requests and pushes to `main` | Checks What's new entries and the PR's declaration |
| `docs-claims.yml` | Pull requests | Fails a change that breaks a citation on the docs site |
| `docker.yml` | Published release, dispatch | Builds and pushes the image |
| `issue-closed-by-pr.yml` | Issue closed | Reopens an issue closed as completed without a merged pull request, except an `Epic:` |
| `ghcr-prune.yml` | Manual only | Deletes old image versions on GHCR |

- `ci.yml` does not start for a change to `**.md`, `docs/**`, `LICENSE` or `.editorconfig` only.
- When `docs-claims.yml` fails, fix the pages in a `grooveshop-docs` pull request from a branch of the same name,
  then run the job again.
- Before `ghcr-prune.yml` deletes anything, keep every tag at or above what production and staging pin. A deleted
  pinned tag breaks pod restarts.

## The jobs of `ci.yml`

`security-scan` (Trivy) runs beside `tested-in-pr`, which decides whether the other jobs run.

| Job | Does |
|---|---|
| `quality` | Typecheck, lint, dependency signature audit (informational) |
| `test-shard`, `test` | Unit and Nuxt tests with coverage |
| `e2e` | `pnpm test:e2e`, a real dev server |
| `build` | Production build with a `.env` of GitHub variables and placeholder secrets |
| `browser-shard`, `browser` | The `browser` project on that build |
| `schema-freshness` | Fails if the generated OpenAPI files differ |
| `release` | semantic-release on a push to `main` |

Jobs that install dependencies use a frozen lockfile. `release` runs only when `tested-in-pr` and `security-scan` succeeded, no
job failed or was cancelled, and none was skipped unless `tested-in-pr` said `tested`.

### Skipping what the pull request already tested

A push to `main` whose tree a green pull-request run already tested skips the other gates: it runs Trivy and
releases.

- The run tests GitHub's test merge of the head into `main`, so a branch behind `main` can skip too.
  `tested-in-pr`'s first step is named `Test merge <sha>` to record it. Keep it first, under that name.
- `build` still runs when `main` has no fonts cache for the tree. Only `build` saves the cache `docker.yml`
  restores.
- The full run happens whenever `.github/scripts/tested_in_pr.sh` cannot prove the skip. That includes a test
  merge that was not into the `main` tip the push moved, different trees, a change to `.github/`, a re-run, a run
  from a fork, or a newest run of the head that did not succeed.
- The script's header holds the whole rule. `test/unit/scripts/tested-in-pr.spec.ts` stubs `gh` for it.
- The coverage badge in the README is drawn on a push to `main` from `test`'s figures, or from the pull-request
  run's when the tests were skipped. The drawing is Django's reusable `coverage-badge.yml`.

### Test shards

- `test-shard` runs `pnpm test:ci --shard` on several runners, each with its own Redis, with the blob reporter.
- `test` ("Unit & Nuxt Tests") merges the blobs, judges the coverage thresholds once, and fails unless every shard
  passed and reported. It runs under `always()`, or a failed shard would leave it skipped and read as passed.
- The coverage provider is `test/helpers/shardedCoverage.ts`: a shard reports only the files it loaded, and the
  merge adds the untouched ones once. Without it such files count twice.

### Browser shards

- `browser-shard` runs on seven runners, all on the one `.output` that `build` packs and uploads
  (`browser-build-<attempt>.tar.zst`, kept a week). The shards take the name from `build`'s output,
  never a fixed one: `build` run again alone leaves the older artifact beside its own.
- The repository is public, so anyone signed in to GitHub can download that archive. No secret may enter the build.
- `browser` ("Browser tests") runs under `always()` and is red unless every shard passed.
- Files are dealt by the seconds each takes (`test/helpers/browserShards.ts`). A new spec needs its seconds in
  `SECONDS`, which `test/unit/scripts/browser-shards.spec.ts` asks for.
- A spec cannot be split between runners, so give a check that grows past two minutes a file per design.
- Do not add shards lightly: each costs a set-up minute, and the account's repositories share GitHub's runner limit.
- To run a failed shard again, use "Re-run failed jobs". It uses the same build. The merge of a re-run pull
  request then runs in full on `main`.

### Concurrency and releases

- A newer run cancels only a pull request's run, grouped by pull-request number (`ci.yml`, `api-contract.yml`,
  `whats-new.yml`, `docs-claims.yml`). Never group by branch name: two forks can share one.
- A push to `main` or a dispatch is never cancelled. A cancel between the version commit and its tag would leave a
  release with no image.
- Releases run one at a time through the `release` job group with `queue: max`. With GitHub's default queue of
  one, an older run could replace a newer one and publish nothing.
- semantic-release reads Conventional Commits and writes the version, `CHANGELOG.md` and a GitHub release with no
  assets. It publishes nothing to npm (`npmPublish: false` only bumps `package.json`), so the job holds no
  `id-token`.

## The image

`docker.yml` runs on a published release and pushes to Docker Hub
(`gro0ve/grooveshop-storefront-ui-node-nuxt`) and GHCR.

- It uses no BuildKit layer cache: it runs on a tag, and no tag can read another tag's cache.
- It restores the fonts cache `ci.yml` saved, so the build need not fetch those fonts from Google.
- Its Trivy image scan reports and never blocks.
- A manual dispatch builds a branch for a staging trial and takes an `image_tag` that must be a pre-release
  (`vX.Y.Z-<suffix>`). Only a release derives the tag from the ref.
- It writes no `.env`. `.dockerignore` keeps every `.env*` file and `test/` out of the context.

`docker/Dockerfile` is a multi-stage build on Node Alpine:

- The build stage installs with a pnpm cache mount, prepares Nuxt, builds and runs `pnpm run check:build`.
- The production stage copies `.output`, `scripts/warm-cache.mjs` and the `shared/` and `i18n/` files that script
  imports, and runs as the `node` user. `test/unit/scripts/warm-cache-image.spec.ts` fails when one is missing.
- Keep `PNPM_VERSION` in step with `packageManager`, and `NODE_VERSION` the same in `docker.yml` and the
  Dockerfile.
