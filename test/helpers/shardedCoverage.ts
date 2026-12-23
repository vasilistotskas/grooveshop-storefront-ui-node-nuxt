/**
 * Coverage that adds up across shards (`--shard` runs, then
 * `--merge-reports`): the `coverage.customProviderModule` of
 * vitest.config.mts. It is Vitest's V8 provider, and a run that is not
 * sharded behaves exactly as that one does.
 *
 * Vitest adds the files no test loaded to every shard's report, through a
 * transform of their own, and merges them by source location with the copy
 * another shard covered. The two transforms do not agree (an untouched
 * `.vue` file of the `nuxt` environment is compiled for SSR, a tested one
 * for the client), so such a file was counted twice: with 3 shards the
 * merged lines fell from 92% to 85% (measured 2026-12-23, Vitest 5.1.2). So
 * a shard reports only what its tests loaded and judges no threshold, and
 * the merge adds the untouched files once.
 */
import v8 from '@vitest/coverage-v8'
import type { CoverageProviderModule, ReportContext } from 'vitest/node'

const shardedV8: CoverageProviderModule = {
  // Bound to Vitest's own module, never copied: the inspector session these
  // open is kept on it, while this file is evaluated again in a test worker
  // whose environment resets its modules (`nuxt`), and a copy lost it.
  startCoverage: v8.startCoverage?.bind(v8),
  takeCoverage: v8.takeCoverage?.bind(v8),
  stopCoverage: v8.stopCoverage?.bind(v8),
  async getProvider() {
    // Loaded here: every test worker imports this module for its collection
    // hooks, and only the main process needs the provider.
    const { V8CoverageProvider } = await import('@vitest/coverage-v8/dist/provider.js')
    type CoverageMap = ReturnType<InstanceType<typeof V8CoverageProvider>['createCoverageMap']>

    class ShardedV8CoverageProvider extends V8CoverageProvider {
      override generateCoverage(context: ReportContext) {
        return super.generateCoverage(this.ctx.config.shard ? { ...context, allTestsRun: false } : context)
      }

      override async reportThresholds(coverage: CoverageMap, allTestsRun: boolean | undefined) {
        if (!this.ctx.config.shard) await super.reportThresholds(coverage, allTestsRun)
      }

      override async mergeReports(shards: unknown[]) {
        const coverage = this.createCoverageMap()
        // Typed `unknown` by Vitest: the map each shard's blob holds.
        for (const shard of shards as CoverageMap[]) coverage.merge(shard)
        // Every module a shard transformed is restored from its blob as an
        // empty stand-in, which would count an untouched file as holding no
        // code: have each transformed again.
        for (const project of [...this.ctx.projects, this.ctx.getRootProject()]) {
          for (const environment of Object.values(project.vite.environments)) environment.moduleGraph.invalidateAll()
        }
        // This process ran no test, so asked for a whole run it reports
        // every included file as untouched: keep those no shard loaded.
        const untouched = await super.generateCoverage({ allTestsRun: true })
        const loaded = new Set(coverage.files())
        untouched.filter(file => !loaded.has(file))
        coverage.merge(untouched)
        await this.generateReports(coverage, true)
      }
    }

    return new ShardedV8CoverageProvider()
  },
}

export default shardedV8
