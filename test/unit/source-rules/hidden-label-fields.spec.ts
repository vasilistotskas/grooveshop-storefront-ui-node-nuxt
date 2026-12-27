import { globSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP, appLabel, readSource } from '../../helpers/sourceText'

/**
 * A field whose label only a screen reader hears takes `HIDDEN_LABEL_FIELD_UI`.
 * Nuxt UI leaves room under a label, 4 px, also under a hidden one, and the
 * field then stands lower than the button beside it (#972). So no other file
 * hides a `label` slot itself, however it hands it on: written in the
 * template, in a constant or spread into another object.
 */
const HIDES_A_LABEL = /\blabel['"]?\s*:\s*(['"`])(?:(?!\1).)*\bsr-only\b/

describe('a field with a hidden label', () => {
  it.each([
    [`:ui="{ label: 'sr-only' }"`, true],
    [`const hidden = { 'label': "p-0 sr-only" }`, true],
    [`{ root: 'flex-1', label: \`sr-only\` }`, true],
    [`{ label: 'font-bold', hint: 'sr-only' }`, false],
    ['<span class="sr-only">', false],
  ])('reads %s', (source, hides) => {
    expect(HIDES_A_LABEL.test(source)).toBe(hides)
  })

  it('is written in one place', () => {
    const hiding = globSync('**/*.{vue,ts}', { cwd: APP })
      .map(file => resolve(APP, file))
      .filter(file => HIDES_A_LABEL.test(readSource(file)))
      .map(appLabel)

    expect(hiding).toEqual(['utils/formField.ts'])
  })
})
