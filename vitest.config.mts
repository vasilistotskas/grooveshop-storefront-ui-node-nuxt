import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import { defineVitestProject } from '@nuxt/test-utils/config'
// Extension is load-bearing, not style. Vite's `configLoader: 'native'`
// hands the config to the runtime's own ESM loader, which does not do
// bundler-style extension resolution — an extensionless relative import
// makes the config unloadable there. `native` is slated to become the
// default in a future Vite major, and 8.x already warns about it on
// every run ("Add the file extension"). TypeScript accepts the
// specifier because Nuxt's generated tsconfig sets
// `allowImportingTsExtensions` with `moduleResolution: Bundler`.
import { DEFAULT_LOCALE } from './i18n/locales.ts'
import * as h3 from 'h3'
import { NITRO_SHIM_IMPORTS } from './test/helpers/nitro/imports.ts'
import { autoImports } from './test/helpers/autoImports.ts'
import { BrowserShardSequencer } from './test/helpers/browserShards.ts'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

// One time zone on every machine, the one CI runs in: a snapshot or an
// assertion that prints a local time otherwise passes on one desk and
// fails on another. Set here, in the main process, because Node applies
// `TZ` only there — a setup file or `test.env` does not reach thread
// workers (vitest docs, "Time Zone Does Not Change in Worker Threads").
process.env.TZ = 'UTC'

/**
 * Nuxt's own source aliases, for the projects that do not boot Nuxt.
 * The `nuxt` project gets them from the generated Nuxt config.
 */
const alias = {
  '~': path('./app'),
  '@': path('./app'),
  '~~': path('.'),
  '@@': path('.'),
  '#shared': path('./shared'),
}

/**
 * `nuxt/server` as a Nitro 2 build provides it. A build replaces the
 * package's portable module with `@nuxt/nitro-server`'s implementation,
 * which runs on h3 v1 events, so the unit project points the import at
 * that same file. It, `nuxt/dist/server` and `nuxt/dist/runtime/server`
 * (`deriveSecret`, the session keys) are inlined so these aliases reach
 * their imports too, and the Nitro runtime they import (virtual
 * modules that exist only inside a build) resolves to the test shim.
 */
const nuxtRequire = createRequire(realpathSync(path('./node_modules/nuxt/package.json')))
const nitroServerRuntime = fileURLToPath(new URL('./dist/runtime/server.mjs', pathToFileURL(nuxtRequire.resolve('@nuxt/nitro-server/package.json'))))
const nitroShim = path('./test/helpers/nitro/runtime.ts')
const serverAlias = [
  ...Object.entries(alias).map(([find, replacement]) => ({ find, replacement })),
  { find: /^nuxt\/server$/, replacement: nitroServerRuntime },
  { find: /^(?:nitropack\/runtime|#internal\/nuxt\/route-rules\.mjs)$/, replacement: nitroShim },
  // `deriveSecret` (the session keys) reads `appSecret` through Nuxt's own
  // runtime-config entry, which a build points at Nitro's config.
  { find: /^nuxt\/internal\/server-runtime-config$/, replacement: nitroShim },
  // The text catalogue is a Nitro virtual module a build provides
  // (`modules/text-catalogue`); the unit project reads a fixture tree.
  { find: /^#text-catalogue$/, replacement: path('./test/helpers/nitro/textCatalogue.ts') },
  // The page builder's blocks are one too (`modules/builder-blocks`); the
  // unit project reads a fixture set.
  { find: /^#builder-blocks$/, replacement: path('./test/helpers/nitro/builderBlocks.ts') },
  // So are the cookie banner's options (`modules/cookies.ts`); the unit
  // project reads a small banner of its own.
  { find: /^#cookie-control-options$/, replacement: path('./test/helpers/nitro/cookieControlOptions.ts') },
]

/**
 * Every test starts from a clean slate: call history AND implementations
 * are reset (`vi.fn(impl)` goes back to `impl`, not to an empty function),
 * spies are restored, and `vi.stubGlobal` / `vi.stubEnv` are undone.
 *
 * No project inherits the root `test` block (each sets `extends: false`,
 * see `projects`), so this is spread into each project explicitly.
 * A test that needs state from an earlier test is order-dependent and
 * wrong; a stub a whole file needs belongs in `beforeEach`.
 */
const isolation = {
  mockReset: true,
  restoreMocks: true,
  unstubGlobals: true,
  unstubEnvs: true,
}

/**
 * The `unit` project resolves auto-imports the way the Nitro build does,
 * so `server/**` runs its REAL dependencies — h3, `server/utils/**`,
 * `shared/**` — and a spec mocks only the boundaries it crosses. The
 * presets mirror nitropack's and Nuxt's nitro presets
 * (`nitropack/dist/core/index.mjs` `resolveImportsOptions`,
 * `@nuxt/nitro-server/dist/index.mjs`): h3's exports filtered exactly as
 * nitropack does, plus Nuxt's `H3Event`/`H3Error`, the `utils/` scan of
 * the server dir, and `nitro.imports.dirs` from nuxt.config.ts. Nitro's own runtime and the module helpers cannot load
 * outside a build and resolve to `test/helpers/nitro/runtime.ts`.
 *
 * `app/utils/**` gets the app side's equivalent for the part a unit test
 * can honour: the `shared/**` scan (`imports.dirs`) and Nuxt's default
 * `utils/` scan. (A `shared/**` file gets the Nitro presets even when app
 * code imports it, so a shared file misusing an h3 helper is not caught
 * here.) Vue and Nuxt composables are not
 * provided — code needing them belongs in the `nuxt` project.
 *
 * Test files are never transformed: they import what they use, as the
 * Nuxt testing docs advise.
 */
const glob = (pattern: string) => path(`./${pattern}`).replaceAll('\\', '/')
const sourceGlob = (dir: string) => glob(`${dir}/**/*.ts`)
const notDeclarations = ['**/*.d.ts', '**/node_modules/**']
const sharedDirs = [sourceGlob('shared')]

const nitroAutoImports = autoImports('nitro', {
  // `app/blocks`: the builder's block definitions are read by the server, so they
  // resolve `defineBlock` and `builderField` as the Nitro build does.
  include: [sourceGlob('server'), sourceGlob('shared'), sourceGlob('app/blocks')],
  exclude: notDeclarations,
  presets: [
    // nitropack: `h3Exports.filter((n) => !/^[A-Z]/.test(n) && n !== "use")`
    { from: 'h3', imports: Object.keys(h3).filter(name => !/^[A-Z]/.test(name) && name !== 'use') },
    // Nuxt's own nitro preset (@nuxt/nitro-server dist/index.mjs) adds the
    // two capitalised values nitropack's filter drops.
    { from: 'h3', imports: ['H3Event', 'H3Error'] },
    { from: glob('test/helpers/nitro/runtime.ts'), imports: [...NITRO_SHIM_IMPORTS] },
  ],
  dirs: [sourceGlob('server/utils'), ...sharedDirs],
})

const appUtilsAutoImports = autoImports('app-utils', {
  include: [sourceGlob('app/utils')],
  exclude: notDeclarations,
  // Nuxt's default `utils/` scan: top-level files and `<dir>/index.ts`.
  dirs: [glob('app/utils/*.ts'), glob('app/utils/*/index.ts'), ...sharedDirs],
})

type NuxtProject = Awaited<ReturnType<typeof defineVitestProject>>

/**
 * Append a setup file that must run AFTER @nuxt/test-utils starts the app.
 *
 * `defineVitestProject` merges our options over Nuxt's with `defu`, which
 * puts a `setupFiles` entry given in the options BEFORE the test-utils
 * entry that calls `setupNuxt()` in its `beforeAll` — so a hook in our
 * file would run against no app. Appending to the resolved list keeps the
 * order explicit.
 */
function withSetupFileAfterNuxt(file: string) {
  return (project: NuxtProject): NuxtProject => {
    const current = project.test?.setupFiles ?? []
    project.test = {
      ...project.test,
      setupFiles: [...(Array.isArray(current) ? current : [current]), file],
    }
    return project
  }
}

export default defineConfig({
  test: {
    // CI deals the browser specs out by their time, every other by vitest's own rule.
    sequence: { sequencer: BrowserShardSequencer },
    coverage: {
      enabled: false,
      // V8, with what CI needs to split the run into shards.
      provider: 'custom',
      customProviderModule: './test/helpers/shardedCoverage.ts',
      reportsDirectory: './coverage',
      reporter: ['text', 'html', 'lcov', 'json', 'json-summary'],
      // A red run is exactly when the report is needed.
      reportOnFailure: true,
      // A floor, not a target: about 2 points under the unit+nuxt run
      // measured on 2026-12-02 (statements 90.32, branches 85.25,
      // functions 88.26, lines 91.10), rounded down. A change that drops
      // coverage below it fails CI; raise it when coverage rises, never
      // lower it to make a run pass.
      thresholds: {
        statements: 88,
        branches: 83,
        functions: 86,
        lines: 89,
      },
      include: ['app/**', 'server/**', 'shared/**'],
      exclude: [
        // Generated from Django's OpenAPI schema; not ours to test.
        'shared/openapi/**',
        'shared/openapi-allauth/**',
        // Type-only modules carry no runtime code.
        'shared/types/**',
        // The webside design: its own templates, whose logic is the
        // composables both designs use and is tested where it lives. Its
        // look is pinned by `test/nuxt/variants/webside/design-render.spec.ts`
        // and the SSR and pixel diffs instead — measured, copies of
        // this size diluted the coverage floor (PR 2's account copies took
        // lines from 70.9% to 64.6%).
        'app/components/variants/webside/**',
        '**/*.d.ts',
      ],
    },
    projects: [
      {
        // No inline project extends this file (`extends: false`; the `nuxt`
        // project gets it from `defineVitestProject`). Since Vitest 5 an
        // inline project extends its declaring config file by default, and
        // Vitest RE-EXECUTES the file for each such project: every
        // evaluation boots Nuxt again through `defineVitestProject` above.
        // Two of those boots ran at once, and each one's @nuxt/fonts wipes
        // `<buildDir>/cache/fonts` (nuxt/fonts#962), so on Windows a run
        // died before any test with EPERM on that rmdir. Nothing here is
        // meant to be inherited: the root `test` block holds only
        // `coverage`, which is a root option.
        extends: false,
        resolve: { alias: serverAlias },
        plugins: [nitroAutoImports, appUtilsAutoImports],
        test: {
          name: 'unit',
          include: ['test/unit/**/*.spec.ts'],
          environment: 'node',
          setupFiles: ['./test/fixtures/setup/nitro.ts'],
          // Nitro's cache module too: `builder-render-epoch.spec.ts` runs the real one, with what it imports of a build stood in for.
          server: { deps: { inline: ['@nuxt/nitro-server', 'nuxt-auth-utils', /[\\/]nuxt[\\/]dist[\\/](?:runtime[\\/])?server[\\/]/, /[\\/]nitropack[\\/]dist[\\/]runtime[\\/]internal[\\/]cache\.mjs$/] } },
          ...isolation,
        },
      },

      await defineVitestProject({
        test: {
          name: 'nuxt',
          include: ['test/nuxt/**/*.spec.ts'],
          environment: 'nuxt',
          ...isolation,
          // Vitest 5.0.4 turned `fsModuleCache` on by default. The `nuxt`
          // project's app entry is a virtual module that @nuxt/test-utils
          // loads under a path inside `node_modules/.pnpm/nuxt@…/dist/app`;
          // replayed from the cache, its relative imports (`./nuxt.js`)
          // fail to resolve and every file in the project errors on the
          // SECOND run (the first, cold run passes). Off for this project;
          // the `unit` project keeps the cache.
          fsModuleCache: false,
          environmentOptions: {
            nuxt: {
              mock: {
                intersectionObserver: true,
                indexedDb: true,
              },
              overrides: {
                // The test Nuxt builds in a folder of its own. Without one,
                // Nuxt's kit puts every non-dev load into
                // `node_modules/.cache/nuxt/.nuxt` (`@nuxt/kit` `loadNuxt`),
                // which `nuxt build` uses as well, and @nuxt/fonts clears its
                // `cache/fonts` on every such load (nuxt/fonts#962): a test
                // run beside a build, or another agent's run, died on Windows
                // with EPERM on that rmdir. `pnpm cleanup` (`nuxt cleanup`)
                // removes the whole `node_modules/.cache`, this folder with it.
                buildDir: 'node_modules/.cache/nuxt-test/.nuxt',
                // Disable manifest fetching during tests to prevent timeout errors
                experimental: {
                  appManifest: false,
                },
                // SEO modules are meaningless in the SPA test harness and only
                // emit "SPA mode detected" / robots warnings into test output.
                aiReady: {
                  enabled: false,
                },
                robots: {
                  enabled: false,
                },
                // nuxt-seo-utils warns that an SPA renders nothing for
                // crawlers unless the site is marked non-indexable, which
                // a test harness is.
                site: {
                  indexable: false,
                },
                // Pin the locale. jsdom reports `navigator.language` as
                // en-US, so once a second platform locale existed
                // @nuxtjs/i18n resolved `en` in the harness — which
                // flipped every translated assertion in test/nuxt to
                // English (loyalty tier names, breadcrumb labels, badge
                // snapshots) and prefixed every href with /en under
                // `prefix_except_default`. These specs assert
                // PLATFORM-DEFAULT behaviour, so browser detection has
                // no business in the harness.
                i18n: {
                  defaultLocale: DEFAULT_LOCALE,
                  detectBrowserLanguage: false,
                },
              },
            },
          },
          // Each file boots its own Nuxt app in `beforeAll`; under a full
          // parallel run that boot competes for CPU with every other
          // worker's and can outlast vitest's 10s hook default.
          hookTimeout: 60000,
        },
      }).then(withSetupFileAfterNuxt('./test/fixtures/setup/nuxt.ts')),

      {
        extends: false,
        resolve: { alias },
        test: {
          name: 'e2e',
          include: ['test/e2e/**/*.spec.ts'],
          // `environment: 'node'` (not 'nuxt') is deliberate here: these
          // tests use `@nuxt/test-utils/e2e`'s `setup()`, which boots a
          // REAL Nuxt/Nitro server in a separate child process and talks to
          // it over HTTP — the in-process happy-dom + mocked-Nuxt-context
          // `nuxt` environment (see the `nuxt` project above) is neither
          // needed nor used by that flow.
          environment: 'node',
          ...isolation,
          // Nuxt allows one dev server per project directory ("Another
          // Nuxt dev server is already running"), so e2e files cannot boot
          // theirs side by side. The suites share one boot through
          // test/e2e/storefront.spec.ts; this keeps a second file safe.
          fileParallelism: false,
          // Booting a real dev server (build + first request) is slower
          // than in-process tests; the SWR test also budgets up to ~45s
          // warming a cold dev server before its timed assertions.
          testTimeout: 120000,
          hookTimeout: 120000,
        },
      },

      {
        // The production build in a real browser: what a shopper gets, which
        // neither happy-dom nor the `e2e` project's dev server is. The specs
        // run in node, on the unit project's auto-imports: they build the
        // store's documents from the real blocks.
        extends: false,
        resolve: { alias: serverAlias },
        plugins: [nitroAutoImports, appUtilsAutoImports],
        test: {
          name: 'browser',
          include: ['test/browser/**/*.spec.ts'],
          environment: 'node',
          ...isolation,
          // Each file starts the production server and a browser of its own
          // (`test/browser/storefront.ts`), so the files run one after the
          // other and the pages of one file side by side, as many as a CI
          // runner has cores.
          fileParallelism: false,
          maxConcurrency: 4,
          // A page is drawn in up to six states, and Playwright's own 30s
          // limit on each wait must end first: it says what did not come.
          testTimeout: 60000,
          hookTimeout: 60000,
        },
      },
    ],
  },
})
