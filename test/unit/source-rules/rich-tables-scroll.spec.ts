import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP, COMPONENTS, readSource, relativeLabel, vueFiles } from '../../helpers/sourceText'

/**
 * A table in rich text never widens the page: `sanitizeRichHtml` puts it in a
 * `.rich-table` box, which scrolls. happy-dom lays nothing out, so the two
 * halves of that in the styles are pinned here (measured at 320, 360 and
 * 390px in a browser, 2026-12-23).
 */
describe('a table in rich text', () => {
  it('scrolls in the box the sanitiser gives it', () => {
    expect(readSource(resolve(APP, 'assets/css/main.css'))).toMatch(/\.rich-table \{\s*@apply [^;]*\boverflow-x-auto\b/)
  })

  it('is never made a block of its own by a renderer', () => {
    const blocks = vueFiles(COMPONENTS)
      .filter(file => /:deep\(table\)[^{]*\{[^}]*display:\s*block/.test(readSource(file)))
      .map(file => relativeLabel(COMPONENTS, file))

    expect(blocks).toEqual([])
  })
})
