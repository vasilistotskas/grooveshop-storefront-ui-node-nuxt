import { execFileSync } from 'node:child_process'
import { posix } from 'node:path'
import { expect, it } from 'vitest'
import { REPO } from '../../helpers/sourceText'

// First matching path wins. Recursive rows cover one kind of file throughout
// a tree (for example all three designs), never an entire app or test project.
const RULES = [
  [/^shared\/openapi(?:-allauth)?\//, 'generated', 'The OpenAPI generator owns these names.'],
  [/^(?:test\/unit\/)?app\/blocks\//, 'block', 'modules/builder-blocks/source.ts discovers *.block.ts. The stem is the snake_case block type.'],
  [/^test\/nuxt\/variants\/[^/]+\/design-render\.spec\.ts$/, 'kebab', 'The design-wide snapshot names a behaviour.'],
  [/^(?:(?:app|test\/fixtures\/texts\/app|test\/nuxt)\/components|test\/nuxt\/variants)\//, 'component', 'Components and their specs use PascalCase or the directory entry index.'],
  [/^(?:app|test\/nuxt)\/pages\/|^(?:test\/unit\/)?server\/(?:api|routes)\//, 'route', 'Addresses use kebab-case with Nuxt parameters and private names.'],
  [/^(?:app|test\/nuxt)\/(?:layouts|middleware|plugins)\//, 'kebab', 'Nuxt entries and their specs use kebab-case.'],
  [/^(?:test\/unit\/)?server\/(?:early-plugins|handlers|middleware|plugins)\//, 'kebab', 'Nitro entries and their specs use kebab-case.'],
  [/^(?:test\/unit\/)?modules\/[^/]+$/, 'kebab', 'Nuxt module entries use kebab-case.'],
  [/^(?:test\/unit\/)?modules\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*\//, 'camel', 'Inside a kebab-case Nuxt module folder, helpers use camelCase.'],
  [/^(?:\.claude\/hooks|(?:test\/unit\/)?scripts)\//, 'kebab', 'Commands and their specs use kebab-case.'],
  [/^[^/]+\.d\.ts$/, 'camel', 'Type declarations use camelCase.'],
  [/^(?:app\/|i18n\/)?[^/]+\.config\.[^/]+$/, 'kebab', 'Config files take the tool name.'],
  [/^(?:app|test\/nuxt)\/[^/]+$/, 'kebab', 'Nuxt app entry points and their specs use kebab-case.'],
  [/^(?:test\/unit\/)?app\/(?:builder|composables|private-preview|providers|stores|types|utils|vendor)\//, 'camel', 'App modules use camelCase after their exports.'],
  [/^(?:test\/unit\/)?server\/utils\//, 'camel', 'Server utilities use camelCase.'],
  [/^(?:test\/unit\/)?shared\/(?:[^/]+$|(?:builder|constants|i18n|schemas|shipping|theme|types|utils)\/)/, 'camel', 'Shared modules and declarations use camelCase.'],
  [/^(?:runtime\/cookies|(?:test\/unit\/)?i18n)\//, 'camel', 'Runtime and locale modules use camelCase.'],
  [/^test\/(?:nuxt\/theme\/|unit\/(?:openapi|source-rules)\/|unit\/server\/[^/]+$)/, 'kebab', 'Contract checks name behaviours in kebab-case.'],
  [/^test\/(?:browser|e2e|fixtures|helpers|nuxt\/(?:builder|composables|stores|utils)|unit\/(?:browser|fixtures))\//, 'camel', 'Test modules and behaviour specs use camelCase.'],
] as const

type Style = typeof RULES[number][1]

function expectedStem(stem: string, style: Style): string {
  if (style === 'component' && (stem === 'index' || /^[A-Z][a-zA-Z0-9]*$/.test(stem))) return stem
  if (style === 'camel' && /^[a-z][a-zA-Z0-9]*$/.test(stem)) return stem
  if (style === 'route' && /^\[(?:\[\w+\]|(?:\.\.\.)?\w+)\]$/.test(stem)) return stem

  const words = stem.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  if (!words.length || /^\d/.test(words[0]!)) words.unshift('name')
  if (style === 'block') return words.join('_')
  if (style === 'route' && stem.startsWith('_')) return '_' + words.join('-')
  if (style === 'kebab' || style === 'route') return words.join('-')
  return words.map((word, i) => i === 0 && style === 'camel' ? word : word[0]!.toUpperCase() + word.slice(1)).join('')
}

function problem(path: string): string | undefined {
  const rule = RULES.find(([pattern]) => pattern.test(path))
  if (!rule) return `${path}: add a folder pattern, style and reason to RULES in file-names.spec.ts`
  const [, style, reason] = rule
  if (style === 'generated') return

  const file = posix.basename(path)
  // Numbered middleware runs in order. Nuxt suffixes describe the runtime,
  // route format or method. A browser spec can also name its design.
  const order = path.includes('/middleware/') ? file.match(/^\d+\./)?.[0] ?? '' : ''
  const suffix = file.match(/(?:\.(?:config|client|server|global|d|xml|json|webmanifest))?(?:\.(?:get|post|patch|put|delete|head|options))?(?:\.spec)?\.[^.]+$/)![0]
  const stem = file.slice(order.length, -suffix.length)
  let expected: string
  if (style === 'block') {
    expected = expectedStem(stem.replace(/\.block$/, ''), style) + '.block'
  }
  else if (path.startsWith('test/browser/')) {
    expected = stem.split('.').map(part => expectedStem(part, style)).join('.')
  }
  else {
    expected = expectedStem(stem, style)
  }
  if (expected !== stem) return `${path} → ${order}${expected}${suffix}. ${reason}`
}

it('names each tracked source file in the style of its folder', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: REPO, encoding: 'utf8' })
    .split('\0').filter(path => /\.(?:[cm]?ts|tsx|vue|mjs)$/.test(path))
  expect(files).toContain('test/unit/source-rules/file-names.spec.ts')
  expect(files.map(problem).filter(Boolean)).toEqual([])
})
