import { relative } from 'node:path'
import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APP } from '../../helpers/sourceText'

/**
 * The action colour (`bg-primary`) is the store's, light or dark, so what is
 * written on it is `--ui-on-primary`, picked for it when the theme is
 * compiled. White, or the inverted text, is unreadable on a yellow (1.53:1).
 * One class list is one quoted string, over lines too.
 */
const FILL = /(?:^|\s)bg-primary(?:\s|$)/
const FIXED_TEXT = /(?:^|\s)text-(?:white|inverted)(?:\s|$)/

describe('text on the action colour', () => {
  it('is never white or the inverted text', () => {
    const files = globSync('**/*.{vue,ts}', { cwd: APP }).map(file => `${APP}/${file}`)
    const offenders = files.flatMap(file => [...readFileSync(file, 'utf8').matchAll(/"[^"]*"|'[^'\n]*'|`[^`]*`/g)]
      .map(([list]) => list.slice(1, -1))
      .filter(list => FILL.test(list) && FIXED_TEXT.test(list))
      .map(list => `${relative(APP, file)}: ${list.trim().replace(/\s+/g, ' ')}`))

    expect(files.length).toBeGreaterThan(500)
    expect(offenders).toEqual([])
  })
})
