import { beforeEach, describe, expect, it } from 'vitest'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The store's rich text, made safe to draw. `sanitizeVisibleArticle` is
 * the article read of a text a page draws in a block of its own (a
 * category's intro or footer), so a text the editor emptied draws no
 * block at all.
 */
describe('useHtmlContent', () => {
  beforeEach(() => {
    setTenant()
  })

  describe('sanitizeVisibleArticle', () => {
    it('gives the text sanitised, as an article', () => {
      const { sanitizeVisibleArticle } = useHtmlContent()

      expect(sanitizeVisibleArticle('<p>Κείμενο <em>εδώ</em></p><script>alert(1)</script>')).toBe('<p>Κείμενο <em>εδώ</em></p>')
    })

    it.each([
      ['an emptied editor field', '<p></p>'],
      ['a paragraph of spaces', '<p> &nbsp; </p>'],
      ['nothing', null],
    ])('gives nothing for %s', (_case, html) => {
      const { sanitizeVisibleArticle } = useHtmlContent()

      expect(sanitizeVisibleArticle(html)).toBe('')
    })
  })
})
