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
/** Any place the store's colour is painted: a solid, an end of a gradient, or the primary scale's 500. */
const PAINTED = /(?:^|\s)(?:bg|from|via|to)-(?:(?:primary|secondary)(?:-500)?|\(--ui-(?:primary|secondary)\))(?:\s|$)/
const WHITE_TEXT = /(?:^|[\s:])text-white(?:\/\d+)?(?:\s|$)/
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

  // The text on a gradient or a painted box is often a child's own class, so the file is searched.
  it('is never white, whole or faded, in a file that paints either, a gradient and the primary scale\'s 500 included', () => {
    const painting = files.filter(file => classLists(file).some(list => PAINTED.test(list)))

    expect(painting.length).toBeGreaterThan(20)
    expect(painting.filter(file => classLists(file).some(list => WHITE_TEXT.test(list))).map(file => relative(APP, file))).toEqual([])
  })
})
