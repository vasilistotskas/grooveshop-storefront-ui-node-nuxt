import { relative } from 'node:path'
import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APP } from '../../helpers/sourceText'

/**
 * The action colour (`bg-primary`) is the store's, light or dark, so what is
 * written on it is `--ui-on-primary`, picked for it when the theme is
 * compiled. White, or the inverted text, is unreadable on a yellow (1.53:1).
 * One class list is one quoted string, over lines too, those inside a bound
 * attribute's expression each on their own. The accent
 * (`bg-secondary`, `--ui-on-secondary`) is the store's too. A mark on the
 * primary scale's 500 (`--ui-on-primary-500`) sits in an element of its own, so
 * there the file that draws the fill is searched.
 */
const FILL = /(?:^|\s)bg-(?:primary|secondary|\(--ui-(?:primary|secondary)\))(?:\s|$)/
const SCALE_FILL = /(?:^|\s)bg-primary-500(?:\s|$)/
const FIXED_TEXT = /(?:^|\s)text-(?:white|inverted)(?:\s|$)/

const files = globSync('**/*.{vue,ts}', { cwd: APP }).map(file => `${APP}/${file}`)
const classLists = (file: string) => [...readFileSync(file, 'utf8').matchAll(/"[^"]*"|'[^'\n]*'|`[^`]*`/g)].flatMap(([list]) => list.split(/['"`]/))

describe('text on the action colour and the accent', () => {
  it('is never white or the inverted text', () => {
    const offenders = files.flatMap(file => classLists(file)
      .filter(list => FILL.test(list) && FIXED_TEXT.test(list))
      .map(list => `${relative(APP, file)}: ${list.trim().replace(/\s+/g, ' ')}`))

    expect(files.length).toBeGreaterThan(500)
    expect(offenders).toEqual([])
  })

  it('is never white or the inverted text on the primary scale\'s 500 either', () => {
    const filling = files.filter(file => classLists(file).some(list => SCALE_FILL.test(list)))

    expect(filling.length).toBeGreaterThan(0)
    expect(filling.filter(file => classLists(file).some(list => FIXED_TEXT.test(list))).map(file => relative(APP, file))).toEqual([])
  })
})
