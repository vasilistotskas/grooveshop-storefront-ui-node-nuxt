import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { BLOCK_TYPE_PATTERN } from '~~/shared/constants/builder'
import { REPO } from '../../helpers/sourceText'

/**
 * Every source file is named in the style of its folder (#1001): `RULES` is
 * the table of folders. `test/unit` and `test/nuxt` mirror the tree they
 * test, so a spec takes the row of its source folder.
 *
 * Folder names are checked only where they are addresses: under `app/pages`,
 * `server/api` and `server/routes`. Other folders are not covered.
 */

// What may follow a name: what Nuxt and the tools read there, a spec's `.spec`, the extension.
const TAIL = /(?:\.(?:client|server|global|config|d))?(?:\.spec)?\.[^.]+$/

const named = (name: RegExp, wrong: string) => (path: string) =>
  name.test(posix.basename(path).replace(TAIL, '')) ? undefined : wrong

// Nuxt's own forms in an address: `[param]`, `[[optional]]`, `[...rest]`, `(group)`.
const NUXT_FORMS = /\[+[^\]]*\]+|\([^)]*\)/g
// Dots stay (`ads.txt`, `index.get`). A leading `_` marks an internal address, a leading `.` is `.well-known`.
const STATIC_PART = /^[._]?[a-z0-9]+(?:[.-][a-z0-9]+)*$/

/** Each style says what is wrong with a path's name, or nothing. */
const STYLES = {
  asIs: () => undefined,
  camel: named(/^[a-z][a-zA-Z0-9]*$/, 'not camelCase'),
  // A browser spec may name its design after its behaviour: `accessibility.webside.spec.ts`.
  dottedCamel: named(/^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)*$/, 'not camelCase'),
  component: named(/^(?:index|[A-Z][a-zA-Z0-9]*)$/, 'not PascalCase or index'),
  kebab: named(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, 'not kebab-case'),
  // Middleware runs in file name order, so a number may lead.
  orderedKebab: named(/^(?:\d+\.)?[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, 'not kebab-case (a run order may lead it: 1.name)'),
  block: (path: string) => {
    const type = /^([^.]+)\.block(?:\.spec)?\.ts$/.exec(posix.basename(path))?.[1]
    return type && BLOCK_TYPE_PATTERN.test(type) ? undefined : 'only blocks live here, as <snake_type>.block.ts'
  },
  // No other name is proposed: it would be another address.
  route: (path: string) => {
    const address = path.replace(/^(?:app\/pages|public|server\/(?:api|routes))\//, '').replace(/(?:\.spec)?\.[^.]+$/, '')
    const part = address.split('/').find(part => !STATIC_PART.test(part.replace(NUXT_FORMS, 'x')))
    return part === undefined ? undefined : `"${part}" is not kebab-case, and the address follows the file name`
  },
}

// The first row that matches a file's source path wins.
const RULES: [folder: RegExp, style: keyof typeof STYLES, reason: string][] = [
  [/^shared\/openapi(?:-allauth)?\//, 'asIs', 'The OpenAPI generator owns these names.'],
  [/^app\/router\.options\.ts$/, 'asIs', 'Nuxt reads the router options from exactly this name.'],
  [/^app\/blocks\//, 'block', 'modules/builder-blocks reads *.block.ts, named after the block type.'],
  [/^app\/components\/variants\/[^/]+\/design-render\.spec\.ts$/, 'kebab', 'A design snapshot spec names a behaviour.'],
  [/^(?:app\/components\/|test\/.*\.vue$)/, 'component', 'Components and their specs are PascalCase.'],
  [/^(?:app\/pages|server\/(?:api|routes))\//, 'route', 'Nuxt and Nitro make an address of the path.'],
  [/^(?:app|server)\/middleware\//, 'orderedKebab', 'Middleware is kebab-case.'],
  [/^(?:app\/(?:layouts|plugins)|server\/(?:early-plugins|handlers|plugins))\//, 'kebab', 'Nuxt and Nitro entries are kebab-case.'],
  [/^modules\/[^/]+$/, 'kebab', 'Nuxt module entries are kebab-case.'],
  [/^modules\/[^/]+\//, 'camel', 'The helpers of a module are camelCase.'],
  [/^(?:\.claude\/hooks|scripts)\//, 'kebab', 'Commands are kebab-case.'],
  [/^public\//, 'route', 'A file served as it stands is its own address.'],
  [/^[^/]+\.d\.ts$/, 'camel', 'Type declarations are camelCase.'],
  [/^(?:app\/|i18n\/)?[^/]+\.config\.[^/]+$/, 'kebab', 'Config files take the tool name.'],
  [/^app\/[^/]+$/, 'kebab', 'Nuxt app entry files are kebab-case.'],
  [/^app\/(?:builder|composables|private-preview|providers|stores|types|utils|vendor)\//, 'camel', 'App modules are camelCase, after their exports.'],
  [/^server\/utils\//, 'camel', 'Server utilities are camelCase.'],
  [/^server\/[^/]+$/, 'kebab', 'A spec of server-wide behaviour names the behaviour.'],
  [/^shared\/(?:[^/]+$|(?:builder|constants|i18n|schemas|shipping|theme|types|utils)\/)/, 'camel', 'Shared modules are camelCase.'],
  [/^(?:runtime\/cookies|i18n)\//, 'camel', 'Runtime and locale modules are camelCase.'],
  [/^test\/(?:nuxt\/theme|unit\/(?:openapi|source-rules))\//, 'kebab', 'Contract checks name behaviours.'],
  [/^test\/browser\//, 'dottedCamel', 'Browser specs name behaviours.'],
  [/^test\/(?:e2e|fixtures|helpers|unit\/(?:browser|fixtures))\//, 'camel', 'Test modules are camelCase.'],
]

const sourcePath = (path: string) => path
  .replace(/^test\/unit\/(?=(?:app|i18n|modules|public|scripts|server|shared)\/)/, '')
  .replace(/^test\/nuxt\/variants\//, 'app/components/variants/')
  .replace(/^test\/nuxt\/(?!theme\/)/, 'app/')

function problem(path: string): string | undefined {
  const source = sourcePath(path)
  const rule = RULES.find(([folder]) => folder.test(source))
  if (!rule) return `${path}: no row covers this folder. Add its style and reason to RULES in file-names.spec.ts.`
  const [, style, reason] = rule
  const wrong = STYLES[style](source)
  return wrong === undefined ? undefined : `${path}: ${wrong}. ${reason}`
}

it.each([
  'app/pages/404.vue',
  'app/pages/account/2fa.vue',
  'app/pages/user-[group].vue',
  'app/pages/(marketing)/[[slug]].vue',
  'server/routes/ads.txt.ts',
  'server/routes/.well-known/api-catalog.get.ts',
  'server/api/_internal/[...path].get.ts',
  'app/router.options.ts',
  'app/blocks/product_grid.block.ts',
  'app/middleware/0.private-preview.global.ts',
  'app/plugins/b2b-pricing.client.ts',
  'modules/text-catalogue/componentName.ts',
  'test/unit/app/plugins/auth.spec.ts',
  'test/unit/app/components/ProductCard.spec.ts',
  'test/unit/app/pages/gift-cards.spec.ts',
  'test/fixtures/GoodComponent.vue',
  'public/push-sw.js',
  'test/unit/public/push-sw.spec.ts',
  'test/browser/accessibility.webside.spec.ts',
])('takes %s', (path) => {
  expect(problem(path)).toBeUndefined()
})

it.each([
  ['app/pages/userProfile.vue', '"userProfile" is not kebab-case, and the address follows the file name. Nuxt and Nitro make an address of the path.'],
  ['app/pages/About_Us/index.vue', '"About_Us" is not kebab-case, and the address follows the file name. Nuxt and Nitro make an address of the path.'],
  ['server/api/BadFolder/index.get.ts', '"BadFolder" is not kebab-case, and the address follows the file name. Nuxt and Nitro make an address of the path.'],
  ['test/unit/app/pages/GiftCards.spec.ts', '"GiftCards" is not kebab-case, and the address follows the file name. Nuxt and Nitro make an address of the path.'],
  ['scripts/BadName.js', 'not kebab-case. Commands are kebab-case.'],
  ['server/plugins/requestLog.ts', 'not kebab-case. Nuxt and Nitro entries are kebab-case.'],
  ['app/middleware/authGate.ts', 'not kebab-case (a run order may lead it: 1.name). Middleware is kebab-case.'],
  ['app/utils/bad-name.js', 'not camelCase. App modules are camelCase, after their exports.'],
  ['app/utils/cart.options.ts', 'not camelCase. App modules are camelCase, after their exports.'],
  ['app/utils/cart.get.ts', 'not camelCase. App modules are camelCase, after their exports.'],
  ['test/nuxt/stores/user-cart.spec.ts', 'not camelCase. App modules are camelCase, after their exports.'],
  ['app/components/product-card.vue', 'not PascalCase or index. Components and their specs are PascalCase.'],
  ['app/blocks/helper.ts', 'only blocks live here, as <snake_type>.block.ts. modules/builder-blocks reads *.block.ts, named after the block type.'],
  ['app/blocks/ProductGrid.block.ts', 'only blocks live here, as <snake_type>.block.ts. modules/builder-blocks reads *.block.ts, named after the block type.'],
  ['tools/release.ts', 'no row covers this folder. Add its style and reason to RULES in file-names.spec.ts.'],
])('refuses %s', (path, message) => {
  expect(problem(path)).toBe(`${path}: ${message}`)
})

it('names each source file in the style of its folder', () => {
  // Untracked files too: a new file is checked before it is added.
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: REPO, encoding: 'utf8' })
    .split('\0')
    // `--cached` still lists a file that was moved without git.
    .filter(path => /\.(?:[cm]?[jt]sx?|vue)$/.test(path) && existsSync(resolve(REPO, path)))
  expect(files).toContain('test/unit/source-rules/file-names.spec.ts')
  expect(files.map(problem).filter(Boolean)).toEqual([])
})
