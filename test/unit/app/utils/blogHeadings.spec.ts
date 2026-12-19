import { describe, it, expect } from 'vitest'
import { anchorHeadings, splitBlogArticle } from '~/utils/blogHeadings'

/**
 * The "On this page" list of a post: every `<h2>` and `<h3>` gets an id
 * of its own and a place in the list, an `<h3>` under the `<h2>` before
 * it.
 */
describe('anchorHeadings', () => {
  it('numbers the headings in reading order and links each by its id', () => {
    const { html, links } = anchorHeadings('<h2>Πρώτο</h2><p>x</p><h2>Δεύτερο</h2>')

    expect(html).toBe('<h2 id="section-1">Πρώτο</h2><p>x</p><h2 id="section-2">Δεύτερο</h2>')
    expect(links).toEqual([
      { id: 'section-1', depth: 2, text: 'Πρώτο' },
      { id: 'section-2', depth: 2, text: 'Δεύτερο' },
    ])
  })

  it('nests an h3 under the h2 before it', () => {
    const { links } = anchorHeadings('<h2>A</h2><h3>A1</h3><h3>A2</h3><h2>B</h2><h3>B1</h3>')

    expect(links.map(link => [link.text, link.children?.map((child: { text: string }) => child.text)])).toEqual([
      ['A', ['A1', 'A2']],
      ['B', ['B1']],
    ])
  })

  it('keeps an h3 with no h2 before it at the top, and a second one beside it', () => {
    const { links } = anchorHeadings('<h3>One</h3><h3>Two</h3>')

    expect(links.map(link => [link.text, link.children])).toEqual([
      ['One', undefined],
      ['Two', undefined],
    ])
  })

  it('reads the words of a heading with markup and character references in it', () => {
    const { links } = anchorHeadings('<h2><strong>Ισχύς</strong> &amp; <em>ένταση</em></h2>')

    expect(links[0]!.text).toBe('Ισχύς & ένταση')
  })

  it('replaces an id the editor already put on a heading, and keeps its other attributes', () => {
    const { html } = anchorHeadings('<h2 class="lead" id="mine" data-x="1">Τίτλος</h2>')

    expect(html).toBe('<h2 class="lead" data-x="1" id="section-1">Τίτλος</h2>')
  })

  it('leaves a heading with no words in it alone and out of the list', () => {
    const { html, links } = anchorHeadings('<h2> <br> </h2><h2>Πραγματικό</h2>')

    expect(html).toBe('<h2> <br> </h2><h2 id="section-1">Πραγματικό</h2>')
    expect(links.map(link => link.id)).toEqual(['section-1'])
  })

  it('ignores the other heading levels', () => {
    const { html, links } = anchorHeadings('<h1>Τίτλος</h1><h4>Μικρό</h4>')

    expect(html).toBe('<h1>Τίτλος</h1><h4>Μικρό</h4>')
    expect(links).toEqual([])
  })

  it('finds a heading that spans lines', () => {
    const { links } = anchorHeadings('<h2>\n  Δύο\n  γραμμές\n</h2>')

    expect(links[0]!.text).toBe('Δύο γραμμές')
  })
})

describe('splitBlogArticle', () => {
  it('keeps the exact markup on both sides of the nearest of three headings', () => {
    const before = '<p>Intro<br></p><h2>A</h2><img src="a">'
    const after = '<h2 id="section-2">B</h2><p>Body</p><h2>C</h2>'
    expect(splitBlogArticle(before + after)).toEqual({ before, after })
  })

  it('uses character offsets even when the last heading is closest', () => {
    const before = '<h2>A</h2><h2>B</h2>'
    const after = '<h2>C</h2><p>The longest section in this article.</p>'
    expect(splitBlogArticle(before + after)).toEqual({ before, after })
  })

  it('never splits at a paragraph or lower heading', () => {
    expect(splitBlogArticle('<p>A</p><h3>B</h3><p>C</p>')).toBeNull()
  })

  it('keeps a leading heading with its body', () => {
    expect(splitBlogArticle('  <h2>First</h2><p>Text</p>')).toBeNull()
  })

  it('refuses a nested nearest heading even with another heading available', () => {
    expect(splitBlogArticle('<p>A</p><h2>B</h2><div><h2>C</h2><p>Text</p></div>')).toBeNull()
  })

  it('reads a self-closed element as opened and closed at once', () => {
    const before = '<p>Intro text here</p>'
    const after = '<h2>Mid</h2><p>After <svg><path d="M0"/></svg></p>'
    expect(splitBlogArticle(before + after)).toEqual({ before, after })
  })

  it('requires content after the split', () => {
    expect(splitBlogArticle('<p>Text</p><h2></h2>')).toBeNull()
  })

  describe('with the post\'s own marker', () => {
    const MARKER = '<div data-builder-slot="blog-post-middle"></div>'

    it('splits at a top-level marker and leaves the marker in neither half', () => {
      const before = '<p>Intro</p><h2>A</h2><p>Text</p>'
      const after = '<p>Outro</p>'
      expect(splitBlogArticle(before + MARKER + after)).toEqual({ before, after })
    })

    it('decides before the heading nearest the middle', () => {
      const before = '<p>Intro</p>'
      const after = '<h2>A</h2><p>The longest section in this article, well past the marker.</p><h2>B</h2><p>More</p>'
      expect(splitBlogArticle(before + MARKER + after)).toEqual({ before, after })
    })

    it.each([
      ['&nbsp;', '<div data-builder-slot="blog-post-middle">&nbsp;</div>'],
      ['a line break', '<div data-builder-slot="blog-post-middle"><br></div>'],
      ['a nested paragraph', '<div data-builder-slot="blog-post-middle"><p>&nbsp;</p></div>'],
    ])('drops a marker holding %s whole', (_label, marker) => {
      const before = '<p>Intro</p>'
      const after = '<p>Outro</p>'
      expect(splitBlogArticle(before + marker + after)).toEqual({ before, after })
    })

    it('matches single quotes, extra attributes and any letter case of the tag', () => {
      const before = '<p>Intro</p>'
      const after = '<p>Outro</p>'
      expect(splitBlogArticle(`${before}<DIV class="x" data-builder-slot='blog-post-middle' id="m"></DIV>${after}`)).toEqual({ before, after })
    })

    it('reads an upper-case attribute name', () => {
      const before = '<p>Intro</p>'
      const after = '<p>Outro</p>'
      expect(splitBlogArticle(`${before}<div DATA-BUILDER-SLOT="blog-post-middle"></div>${after}`)).toEqual({ before, after })
    })

    it('reads an unquoted value', () => {
      const before = '<p>Intro</p>'
      const after = '<p>Outro</p>'
      expect(splitBlogArticle(`${before}<DIV DATA-BUILDER-SLOT=blog-post-middle></DIV>${after}`)).toEqual({ before, after })
    })

    it('does not read another slot value as the marker', () => {
      const before = '<p>Intro</p><h2>A</h2>'
      const after = '<h2>B</h2><p>Text</p>'
      expect(splitBlogArticle(`${before}<div data-builder-slot="other"></div>${after}`)).toEqual({
        before: `${before}<div data-builder-slot="other"></div>`,
        after,
      })
    })

    it('does not read the attribute inside another attribute\'s value', () => {
      expect(splitBlogArticle('<p>A</p><div title=\'data-builder-slot="blog-post-middle"\'></div><p>B</p>')).toBeNull()
    })

    it('ignores a nested marker and falls back to the heading', () => {
      const before = '<p>Intro</p><h2>A</h2>'
      const after = `<h2>B</h2><div>${MARKER}<p>Text</p></div>`
      expect(splitBlogArticle(before + after)).toEqual({ before, after })
    })

    it('keeps a second top-level marker in the second half', () => {
      const before = '<p>Intro</p>'
      const after = `<p>Middle</p>${MARKER}<p>Outro</p>`
      expect(splitBlogArticle(before + MARKER + after)).toEqual({ before, after })
    })

    it('gives null when nothing visible comes before the marker', () => {
      expect(splitBlogArticle(`<p>&nbsp;</p>${MARKER}<p>Outro</p><h2>A</h2><p>Text</p>`)).toBeNull()
    })

    it('gives null when nothing visible comes after the marker', () => {
      expect(splitBlogArticle(`<h2>A</h2><p>Intro</p>${MARKER}<p><br></p>`)).toBeNull()
    })

    it('gives null for a marker that is never closed', () => {
      expect(splitBlogArticle('<p>Intro</p><div data-builder-slot="blog-post-middle"><p>Outro</p>')).toBeNull()
    })
  })
})
