import { describe, expect, it, beforeAll } from 'vitest'
import YAML from 'yaml'
import { SUPPORTED_LOCALES } from '~~/i18n/locales'
import { shapeMismatch } from '../../helpers/messageParity'
import { APP, appLabel, parseSfc, readSource, vueFiles, WEBSIDE_DESIGN, withoutComments } from '../../helpers/sourceText'

/**
 * Component-level messages live in per-SFC `<i18n lang="yaml">` blocks,
 * NOT in `i18n/locales/**`, so the JSON bundles say nothing about them.
 * `i18n.config.mts` sets `fallbackLocale: 'el'` with `fallbackWarn:
 * false`, which means a block that declares only `el` renders GREEK on
 * `/en` — silently, with no warning anywhere.
 *
 * So every block declares every supported locale, with the SAME keys as
 * the default one and no empty values. A half-translated block is worse
 * than an absent translation: the missing keys fall back per-key, so one
 * component renders in two languages at once — and an empty string
 * renders nothing at all. Each translation also keeps the placeholders and
 * plural forms of the default one: dropping `{amount}` or a plural form
 * drops the amount or the count it was meant to show.
 */
const DEFAULT_BLOCK_LOCALE = 'el'

/**
 * Messages whose translation names a parameter the default leaves out, on
 * purpose. `Products/CategoryChips` `all_in`: the English chip reads "All
 * {name}"; the Greek one does not name the category, which it would have to
 * decline ("Όλη η κατηγορία"). The call passes `name` either way.
 */
const DIFFERENT_BY_DESIGN = new Set(['components/Products/CategoryChips.vue all_in'])

/** Every leaf of a message tree as `path` → value. */
function leaves(value: unknown, prefix = ''): Array<[string, unknown]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [[prefix, value]]
  return Object.entries(value as Record<string, unknown>).flatMap(
    ([key, nested]) => leaves(nested, prefix ? `${prefix}.${key}` : key),
  )
}

interface Block { file: string, messages: Record<string, unknown> }

let blocks: Block[]

beforeAll(() => {
  blocks = vueFiles(APP)
    .flatMap(file => parseSfc(file).customBlocks
      .filter(block => block.type === 'i18n')
      .map(block => ({ file: appLabel(file), messages: (YAML.parse(block.content) ?? {}) as Record<string, unknown> })))
})

/** The Greek letters a component holds outside its texts and comments. */
const greekIn = (source: string) => withoutComments(source.replace(/<i18n[\s\S]*?<\/i18n>/g, '')).match(/\p{Script=Greek}+/gu) ?? []

describe('webside\'s components', () => {
  it('hold no Greek outside their texts, which an English page would show', () => {
    expect(vueFiles(WEBSIDE_DESIGN).filter(file => greekIn(readSource(file)).length > 0).map(appLabel)).toEqual([])
  })

  it.each([
    ['<template><p>Καλάθι</p></template>', ['Καλάθι']],
    ['<template><p :title="\'Όλα\'" /></template>', ['Όλα']],
    ['<template><!-- «Καλάθι» --><p>{{ t(\'cart\') }}</p></template>\n<i18n lang="yaml">\nel:\n  cart: Καλάθι\n</i18n>', []],
  ])('judges %s', (source, found) => {
    expect([...greekIn(source)]).toEqual(found)
  })
})

describe('inline <i18n> blocks', () => {
  it('finds the blocks at all', () => {
    // A guard on the guard: a refactor that renames the block or moves
    // the messages elsewhere must not turn this suite into a no-op.
    expect(blocks.length).toBeGreaterThan(150)
  })

  it('declare every supported locale', () => {
    const missing = blocks.flatMap(({ file, messages }) =>
      SUPPORTED_LOCALES.filter(locale => !messages[locale]).map(locale => `${file} [${locale}]`),
    )

    expect(missing, 'a missing locale renders the Greek fallback').toEqual([])
  })

  it('declare the same keys in every locale as in the default one', () => {
    const mismatched: string[] = []
    for (const { file, messages } of blocks) {
      const expected = leaves(messages[DEFAULT_BLOCK_LOCALE]).map(([path]) => path).sort()
      for (const locale of SUPPORTED_LOCALES) {
        if (locale === DEFAULT_BLOCK_LOCALE || !messages[locale]) continue
        const actual = leaves(messages[locale]).map(([path]) => path).sort()
        const onlyDefault = expected.filter(k => !actual.includes(k))
        const onlyLocale = actual.filter(k => !expected.includes(k))
        if (onlyDefault.length || onlyLocale.length) {
          mismatched.push(`${file} [${locale}] missing: ${onlyDefault.join(', ') || '—'} / extra: ${onlyLocale.join(', ') || '—'}`)
        }
      }
    }

    expect(mismatched).toEqual([])
  })

  it('leave no message empty', () => {
    const empty = blocks.flatMap(({ file, messages }) =>
      SUPPORTED_LOCALES.flatMap(locale =>
        leaves(messages[locale])
          .filter(([, value]) => value === null || value === '')
          .map(([path]) => `${file} [${locale}] ${path}`),
      ),
    )

    expect(empty, 'an empty message renders nothing').toEqual([])
  })

  it('give every message the placeholders and plural forms of the default locale', () => {
    const differing: string[] = []
    for (const { file, messages } of blocks) {
      const expected = new Map(leaves(messages[DEFAULT_BLOCK_LOCALE]))
      for (const locale of SUPPORTED_LOCALES) {
        if (locale === DEFAULT_BLOCK_LOCALE) continue
        for (const [path, value] of leaves(messages[locale])) {
          const original = expected.get(path)
          if (typeof original !== 'string' || typeof value !== 'string') continue
          if (DIFFERENT_BY_DESIGN.has(`${file} ${path}`)) continue
          const mismatch = shapeMismatch(original, value)
          if (mismatch) differing.push(`${file} [${locale}] ${path}: ${mismatch}`)
        }
      }
    }

    expect(differing).toEqual([])
  })
})
