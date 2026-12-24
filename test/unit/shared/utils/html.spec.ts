import DOMPurify from 'isomorphic-dompurify'
import { describe, it, expect, vi } from 'vitest'
import { Window } from 'happy-dom'
import {
  buildMediaStreamUrl,
  decodeHtmlEntities,
  defaultHtmlImageConfig,
  faqFromHtml,
  hasFaqAccordion,
  htmlToPlainText,
  PAGE_CONTENT_MAX_WIDTH,
  sanitizeRichHtml,
  stripCloudflareImagePrefix,
  transformHtmlImages,
  youTubeVideoIds,
} from '~~/shared/utils/html'

/** Videos YouTube says are not Made For Kids: the only ones with a player. */
const PLAYABLE = ['eIiZ-JHL5aw', 'vrd010OWYBg', 'frC_MO1lVaE', 'AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC', 'DDDDDDDDDDD']
  .map(videoId => ({ videoId, madeForKids: false }))

const VIDEO_TEXTS = {
  play: 'Αναπαραγωγή βίντεο',
  watch: 'Δείτε το βίντεο στο YouTube (ανοίγει σε νέα καρτέλα)',
  external: 'Ανοίγει στο YouTube, σε νέα καρτέλα',
  notice: 'Το βίντεο παίζει από το YouTube. Ισχύουν οι {terms} και η {privacy}.',
  terms: 'Όροι Παροχής Υπηρεσιών του YouTube',
  privacy: 'Πολιτική Απορρήτου της Google',
  editor: null,
}

const OPTIONS = {
  videoTexts: VIDEO_TEXTS,
  embeddedVideos: PLAYABLE,
  mediaStreamBaseUrl: 'https://assets.example.gr/media_stream-image',
  externalLinksNewTab: false,
  storeHosts: ['example.gr', 'api.example.gr', 'assets.example.gr', 'static.example.gr'],
  imageZoomLabel: null,
  openFirstFaq: false,
  tableLabel: 'Πίνακας',
}

/** The text a reader gets from sanitised HTML. */
const textOf = (html: string): string => new Window().document.createRange().createContextualFragment(html).textContent ?? ''

describe('stripCloudflareImagePrefix', () => {
  it('recovers the source path from a Cloudflare Image Resizing URL', () => {
    expect(
      stripCloudflareImagePrefix(
        '/cdn-cgi/image/format=webp/media/webside/uploads/tinymce/a.png',
      ),
    ).toBe('/media/webside/uploads/tinymce/a.png')
  })

  it('handles multi-option transforms', () => {
    expect(
      stripCloudflareImagePrefix(
        '/cdn-cgi/image/format=webp,width=800,quality=75/media/b.png',
      ),
    ).toBe('/media/b.png')
  })

  it('leaves ordinary paths untouched', () => {
    expect(stripCloudflareImagePrefix('/media/webside/c.png')).toBe(
      '/media/webside/c.png',
    )
    expect(stripCloudflareImagePrefix('/cdn-cgi/trace')).toBe('/cdn-cgi/trace')
  })
})

describe('buildMediaStreamUrl', () => {
  const config = {
    ...defaultHtmlImageConfig,
    mediaStreamOrigin: 'https://assets.example.gr',
    mediaStreamPath: '/media_stream-image',
  }

  it('does not embed a Cloudflare transform prefix in the object key', () => {
    // Regression: a pasted CF-transformed src produced
    // /media_stream-image/cdn-cgi/image/format=webp/media/... which 404s.
    const url = buildMediaStreamUrl(
      'https://static.example.gr/cdn-cgi/image/format=webp/media/x/a.png',
      config,
    )

    expect(url).not.toContain('cdn-cgi')
    expect(url).toBe(
      'https://assets.example.gr/media_stream-image/media/x/a.png/0/0/contain/entropy/transparent/0/100.avif',
    )
  })

  it('builds the same URL for the already-clean source', () => {
    expect(
      buildMediaStreamUrl('https://static.example.gr/media/x/a.png', config),
    ).toBe(
      'https://assets.example.gr/media_stream-image/media/x/a.png/0/0/contain/entropy/transparent/0/100.avif',
    )
  })
})

describe('decodeHtmlEntities', () => {
  it('decodes the named references a rich-text editor emits', () => {
    expect(decodeHtmlEntities('Johnson &amp; Johnson')).toBe('Johnson & Johnson')
    expect(decodeHtmlEntities('&quot;quoted&quot;')).toBe('"quoted"')
    expect(decodeHtmlEntities('a &lt; b &gt; c')).toBe('a < b > c')
    expect(decodeHtmlEntities('caf&eacute;')).toBe('caf&eacute;')
  })

  it('decodes decimal and hexadecimal numeric references', () => {
    expect(decodeHtmlEntities('&#8364;20')).toBe('€20')
    expect(decodeHtmlEntities('&#x1F600;')).toBe('😀')
    expect(decodeHtmlEntities('&#913;&#946;')).toBe('Αβ')
  })

  it('decodes each reference exactly once', () => {
    // The literal text `&lt;` was written as `&amp;lt;`. Decoding in two
    // passes would collapse it to `<` and lose what the author wrote.
    expect(decodeHtmlEntities('&amp;lt;script&amp;gt;')).toBe('&lt;script&gt;')
  })

  it('leaves an unknown or malformed reference untouched', () => {
    expect(decodeHtmlEntities('&bogus;')).toBe('&bogus;')
    expect(decodeHtmlEntities('Tom & Jerry')).toBe('Tom & Jerry')
    expect(decodeHtmlEntities('50% off & more')).toBe('50% off & more')
  })

  it('refuses code points that String.fromCodePoint would reject', () => {
    expect(decodeHtmlEntities('&#xD800;')).toBe('&#xD800;')
    expect(decodeHtmlEntities('&#0;')).toBe('&#0;')
  })

  it('handles empty input', () => {
    expect(decodeHtmlEntities('')).toBe('')
    expect(decodeHtmlEntities('no entities here')).toBe('no entities here')
  })
})

describe('faqFromHtml', () => {
  const block = (summary: string, body: string) => `<details class="mce-accordion">\n<summary>${summary}</summary>\n${body}\n</details>`

  it('reads each question and its answer as plain text', () => {
    const html = `<h2>Συχνές Ερωτήσεις</h2>${block('<span style="font-size: 14pt;">Πόσο κρατάει;</span>', '<p><span>Δύο μέρες.</span></p><p>Περίπου.</p>')}`

    expect(faqFromHtml(html)).toEqual([{ question: 'Πόσο κρατάει;', answer: 'Δύο μέρες. Περίπου.' }])
  })

  it.each(['How long?', 'Πόσο κρατάει;', 'Πόσο κρατάει\u037E'])('takes %s for a question', (question) => {
    expect(faqFromHtml(block(question, '<p>Α</p>')).map(item => item.question)).toEqual([question])
  })

  it('leaves out a collapsed section that is no question, and a question with no answer', () => {
    expect(faqFromHtml(block('Σημειώσεις', '<p>Κάτι</p>') + block('Πόσο;', '<p>&nbsp;</p>'))).toEqual([])
  })

  it('answers nothing for a text without any', () => {
    expect(faqFromHtml('<p>Κείμενο</p>')).toEqual([])
    expect(faqFromHtml(null)).toEqual([])
  })
})

describe('htmlToPlainText', () => {
  it('strips tags, decodes references and collapses whitespace', () => {
    expect(htmlToPlainText('<p>Tom &amp; Jerry</p>')).toBe('Tom & Jerry')
    expect(htmlToPlainText('<h2>Title</h2>\n\n<p>Body   copy</p>')).toBe('Title Body copy')
  })

  it('keeps escaped markup the author wrote as visible text', () => {
    // Proves the order: tags are stripped BEFORE entities are decoded.
    // Decoding first would turn this into a real tag and delete it.
    expect(htmlToPlainText('<p>&lt;div&gt; is a block element</p>'))
      .toBe('<div> is a block element')
  })

  it('collapses the non-breaking spaces a WYSIWYG body is full of', () => {
    expect(htmlToPlainText('<p>Greek&nbsp;&nbsp;copy</p>')).toBe('Greek copy')
  })

  it('handles empty input', () => {
    expect(htmlToPlainText('')).toBe('')
    expect(htmlToPlainText('<p></p>')).toBe('')
  })

  // A product description written with no whitespace between its tags
  // read "σπίτι.Συμβατό" in the page's meta description and JSON-LD.
  it('keeps the words of adjacent blocks apart', () => {
    expect(htmlToPlainText('<p>Για το σπίτι.</p><ul><li>Συμβατό</li><li>Ανθεκτικό</li></ul>'))
      .toBe('Για το σπίτι. Συμβατό Ανθεκτικό')
    expect(htmlToPlainText('Πρώτη<br>Δεύτερη<br/>Τρίτη')).toBe('Πρώτη Δεύτερη Τρίτη')
    expect(htmlToPlainText('<div class="x"><h2>Τίτλος</h2><p>Κείμενο</p></div>')).toBe('Τίτλος Κείμενο')
  })

  it('joins text across inline tags, which can sit inside a word', () => {
    expect(htmlToPlainText('<p>w<b>or</b>d and <a href="/x">a link</a></p>')).toBe('word and a link')
  })
})

describe('sanitizeRichHtml', () => {
  const sanitize = (html: string | null | undefined) => sanitizeRichHtml(html, OPTIONS)

  it('keeps an FAQ item exactly as the editor saves it', () => {
    // What the editor saves, measured on staging: closed, the answer as
    // the element's own children. `.article` styles it as the mobile
    // footer's accordion (assets/css/main.css).
    const html
      = '<details class="mce-accordion">\n'
        + '<summary>Πόσο κρατά η μπαταρία;</summary>\n'
        + '<p>Περίπου <strong>2 μέρες</strong> σε κανονική χρήση.</p>\n'
        + '</details>'

    expect(sanitize(html)).toBe(html)
  })

  describe('a builder slot marker', () => {
    it.each([
      ['empty', '<div data-builder-slot="blog-post-middle"></div>'],
      ['padded with &nbsp;', '<div data-builder-slot="blog-post-middle">&nbsp;</div>'],
      ['padded with a line break', '<div class="x" data-builder-slot=\'blog-post-middle\'><br></div>'],
      ['holding content', '<div data-builder-slot="other"><p>Inside <strong>it</strong></p></div>'],
    ])('is removed with its contents when %s, and the text around it is kept exactly', (_label, marker) => {
      expect(sanitize(`<p>before</p>${marker}<p>after</p>`)).toBe('<p>before</p><p>after</p>')
    })

    it('leaves what follows it sanitised', () => {
      expect(sanitize('<div data-builder-slot></div><img src=x onerror=alert(1)>')).toBe('<img src="x">')
    })

    it('stays on the element for every other DOMPurify caller', () => {
      sanitize('<div data-builder-slot="blog-post-middle"></div>')
      expect(DOMPurify.sanitize('<div data-builder-slot="blog-post-middle">x</div>')).toBe('<div data-builder-slot="blog-post-middle">x</div>')
    })

    it('is removed when nested', () => {
      expect(sanitize('<section><p>before</p><div data-builder-slot="blog-post-middle"><p>x</p></div><p>after</p></section>'))
        .toBe('<section><p>before</p><p>after</p></section>')
    })
  })

  it('keeps an allow-listed video embed, behind its play button', () => {
    const html
      = '<p>before</p>'
        + '<iframe src="https://player.vimeo.com/video/76979871" '
        + 'allowfullscreen title="v"></iframe>'
        + '<p>after</p>'

    const out = sanitize(html)

    expect(out).not.toContain('<iframe')
    expect(out).toContain('https://player.vimeo.com/video/76979871')
    expect(out).toContain('before')
    expect(out).toContain('after')
  })

  it('strips an iframe from a non-allow-listed origin', () => {
    const out = sanitize(
      '<iframe src="https://evil.example/x"></iframe><p>kept</p>',
    )

    expect(out).not.toContain('<iframe')
    expect(out).not.toContain('evil.example')
    expect(out).toContain('kept')
  })

  it('never permits srcdoc, even on an allow-listed origin', () => {
    // srcdoc opens a full nested document with no origin of its own —
    // DOMPurify's stated reason for forbidding iframe by default.
    const out = sanitize(
      '<iframe src="https://www.youtube.com/embed/a" '
      + 'srcdoc="<script>alert(1)</script>"></iframe>',
    )

    expect(out).not.toContain('srcdoc')
    expect(out).not.toContain('alert(1)')
  })

  it('still removes scripts and event handlers', () => {
    const out = sanitize(
      '<script>alert(1)</script>'
      + '<img src=x onerror="alert(2)">'
      + '<a href="javascript:alert(3)">x</a>',
    )

    expect(out).not.toContain('<script')
    expect(out).not.toContain('onerror')
    expect(out).not.toContain('javascript:')
  })

  describe('where a link opens', () => {
    /** Each link's target and rel, as the page gets them. */
    const linksOf = (html: string, options = OPTIONS) => [
      ...new Window().document.createRange().createContextualFragment(sanitizeRichHtml(html, options)).querySelectorAll('a'),
    ].map(a => ({ href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel') }))

    // Post 78 on webside: the editor saved target="_blank", the page showed only rel.
    it('keeps the new tab the editor set, with noopener noreferrer', () => {
      expect(linksOf('<p><a href="https://netive.gr/" target="_blank" rel="noopener noreferrer">netive</a></p>')).toEqual([
        { href: 'https://netive.gr/', target: '_blank', rel: 'noopener noreferrer' },
      ])
    })

    it('adds noopener noreferrer to a new tab whatever rel the body carried, keeping its own tokens', () => {
      expect(linksOf('<a href="https://a.test/" target="_BLANK" rel="nofollow">a</a><a href="https://b.test/" target="_blank">b</a>')).toEqual([
        { href: 'https://a.test/', target: '_blank', rel: 'nofollow noopener noreferrer' },
        { href: 'https://b.test/', target: '_blank', rel: 'noopener noreferrer' },
      ])
    })

    it('drops any other target, and a target on anything but a link', () => {
      const out = sanitize('<a href="https://a.test/" target="frame1">a</a><span target="_blank">s</span>')

      expect(out).toBe('<a href="https://a.test/">a</a><span>s</span>')
    })

    it('leaves links alone while the store has not asked for new tabs', () => {
      expect(linksOf('<a href="https://other.test/x">x</a>')).toEqual([
        { href: 'https://other.test/x', target: null, rel: null },
      ])
    })

    it('opens every link to another host in a new tab when the store asks for it', () => {
      const on = { ...OPTIONS, externalLinksNewTab: true }

      expect(linksOf('<a href="https://other.test/x">x</a><a href="http://Other2.test">y</a>', on)).toEqual([
        { href: 'https://other.test/x', target: '_blank', rel: 'noopener noreferrer' },
        { href: 'http://Other2.test', target: '_blank', rel: 'noopener noreferrer' },
      ])
    })

    it('opens them in a browser without URL.canParse (Chrome before 120, Safari before 17)', () => {
      vi.spyOn(URL, 'canParse').mockImplementation(() => {
        throw new TypeError('URL.canParse is not a function')
      })

      expect(linksOf('<a href="https://other.test/x">x</a>', { ...OPTIONS, externalLinksNewTab: true })).toEqual([
        { href: 'https://other.test/x', target: '_blank', rel: 'noopener noreferrer' },
      ])
    })

    it('keeps what the editor chose on links to the own hosts of the store, relative links and non-web links', () => {
      const on = { ...OPTIONS, externalLinksNewTab: true }

      expect(linksOf(
        '<a href="https://example.gr/blog">own</a>'
        + '<a href="https://www.EXAMPLE.gr/">www</a>'
        + '<a href="https://assets.example.gr/file.pdf" target="_blank">asset</a>'
        + '<a href="/products">relative</a>'
        + '<a href="mailto:info@example.gr">mail</a>',
        on,
      ).map(({ target }) => target)).toEqual([null, null, '_blank', null, null])
    })
  })

  it('keeps ordinary links and images', () => {
    // Regression guard for the rejected approach: pinning
    // ALLOWED_URI_REGEXP to the video hosts would have satisfied the
    // iframe requirement while stripping every normal href/src out of
    // a blog post.
    const out = sanitize(
      '<p><a href="https://example.com/a">link</a>'
      + '<img src="https://cdn.example.com/i.png" alt="i"></p>',
    )

    expect(out).toContain('https://example.com/a')
    expect(out).toContain('https://cdn.example.com/i.png')
  })

  it('drops the typeface and the Word-only properties from text pasted from Word', () => {
    // As webside's posts store it (post 23): the span named Roboto, the
    // face downloaded mid-render and the paragraph reflowed (CLS 0.115).
    const out = sanitize(
      '<p class="MsoNormal" style="line-height: 115%; mso-ansi-language: EL">'
      + '<span style="font-family: Roboto; font-size: 12.0pt; color: #3364ff">text</span>'
      + '<span style="font: italic 12pt Roboto">shorthand</span></p>',
    )

    expect(out).toBe(
      '<p style="line-height: 115%">'
      + '<span style="font-size: 12.0pt; color: #3364ff">text</span>'
      + '<span>shorthand</span></p>',
    )
  })

  it('keeps a declaration whose value carries a semicolon', () => {
    const style = 'background-image: url("data:image/png;base64,AAAA"); font-family: Roboto'

    expect(sanitize(`<div style='${style}'>x</div>`))
      .toBe('<div style="background-image: url(&quot;data:image/png;base64,AAAA&quot;)">x</div>')
  })

  it('keeps the classes an author set and drops the ones Word set', () => {
    expect(sanitize('<p class="MsoListParagraph lead msocomoff">x</p>'))
      .toBe('<p class="lead">x</p>')
  })

  it('turns the empty comment links Word leaves into plain targets and keeps a comment reference with text', () => {
    const out = sanitize(
      '<p>a<a id="_anchor_1" class="msocomanchor" '
      + 'href="https://d.docs.live.net/351b/Content.docx#_msocom_1"></a>'
      + '<a href="#_msocom_2">[A2]</a></p>',
    )

    // The empty link is gone; its id stays for the comment's back-link.
    expect(out).toBe('<p>a<span id="_anchor_1"></span><a href="#_msocom_2">[A2]</a></p>')
  })

  // The samples below are the bodies of webside's posts 4, 16, 17, 23, 26
  // and 30 as the API serves them: the anchors that axe `link-name` and
  // Lighthouse `crawlable-anchors` flagged.
  describe('links an editor leaves behind', () => {
    it.each([
      ['a space (post 4)', '<a style="color: #3364ff; text-decoration: underline;" href="https://webside.gr/blog/post/21/phishing-pos-na-prostateuteis" target="_blank" rel="noopener noreferrer"> </a>'],
      ['a space on an external link (post 23)', '<a style="color: #3364ff; text-decoration: underline;" href="https://www.techtarget.com/iotagenda/definition/RFID-radio-frequency-identification" target="_blank" rel="noopener noreferrer"> </a>'],
      ['a non-breaking space (post 26)', '<a href="https://example.com/" rel="noopener noreferrer"><strong><span>&nbsp;</span></strong></a>'],
    ])('removes the link with an href and only %s, keeping its spacing', (_name, link) => {
      const out = sanitize(`<p>word${link}word</p>`)

      expect(out).not.toContain('<a')
      // The words stay apart: the space or `&nbsp;` the link held is still there.
      expect(textOf(out)).toMatch(/^word\s+word$/)
    })

    it.each([
      ['a space', '<a href="https://example.com/"> </a>', 'word word'],
      ['a non-breaking space', '<a href="https://example.com/">&nbsp;</a>', 'word word'],
      ['nothing', '<a href="https://example.com/"></a>', 'wordword'],
    ])('does not join the words around an empty link holding %s', (_name, link, text) => {
      const out = sanitize(`<p>word${link}word</p>`)

      expect(textOf(out)).toBe(text)
    })

    it.each([
      [
        'post 16',
        '<a style="color: #e03e2d;" rel="noopener noreferrer"><span style="--darkreader-inline-color: #ff1a1a;">Παράδειγμα λάθος </span></a>',
        '<span style="--darkreader-inline-color: #ff1a1a;">Παράδειγμα λάθος </span>',
      ],
      [
        'post 17',
        '<a style="color: #e03e2d;" rel="noopener noreferrer"><strong><span><span>Λάθος&nbsp;</span></span></strong></a>',
        '<strong><span><span>Λάθος&nbsp;</span></span></strong>',
      ],
      [
        'post 26',
        '<a rel="noopener noreferrer"><span>Οι περισσότεροι σύγχρονοι δρομολογητές είναι εξοπλισμένοι με ένα κουμπί WPS.</span></a>',
        '<span>Οι περισσότεροι σύγχρονοι δρομολογητές είναι εξοπλισμένοι με ένα κουμπί WPS.</span>',
      ],
    ])('unwraps a link with no href and keeps its text (%s)', (_name, link, kept) => {
      expect(sanitize(`<p>${link}</p>`)).toBe(`<p>${kept}</p>`)
    })

    it('unwraps a link with no href that holds only whitespace, keeping the spacing (posts 16, 23, 26, 30)', () => {
      expect(sanitize(
        '<p>a<a style="mso-comment-reference: MΓ_8; mso-comment-date: 20240923T2240;" rel="noopener noreferrer">&nbsp;</a>'
        + '<a rel="noopener noreferrer"><span>&nbsp;</span></a>b</p>',
      )).toBe('<p>a&nbsp;<span>&nbsp;</span>b</p>')
    })

    it('keeps a link with an href that has a name: text, a named image, aria-label, title, a resolved aria-labelledby', () => {
      const out = sanitize(
        '<p><a href="https://example.com/a">text</a>'
        + '<a href="https://example.com/b"><img src="/media/x.png" alt="x"></a>'
        + '<a href="https://example.com/c" aria-label="Open c"></a>'
        + '<a href="https://example.com/d" title="Open d"></a>'
        + '<a href="https://example.com/e" aria-labelledby="name-e"></a>'
        + '<a href="https://example.com/f"><img src="/media/f.png" alt="" title="Open f"></a>'
        + '<span id="name-e">Open e</span></p>',
      )

      expect(out).toContain('<a href="https://example.com/a">text</a>')
      expect(out).toContain('<a href="https://example.com/b"><img')
      expect(out).toContain('<a href="https://example.com/c" aria-label="Open c"></a>')
      expect(out).toContain('<a href="https://example.com/d" title="Open d"></a>')
      expect(out).toContain('<a href="https://example.com/e" aria-labelledby="name-e"></a>')
      expect(out).toContain('<a href="https://example.com/f"><img')
    })

    it.each([
      ['alt=""', '<img src="/media/x.png" alt="">'],
      ['no alt', '<img src="/media/x.png">'],
      ['role="presentation"', '<img src="/media/x.png" alt="x" role="presentation">'],
      ['role="none"', '<img src="/media/x.png" alt="x" role="none">'],
    ])('unwraps a link whose only content is a decorative image (%s) and keeps the image', (_name, image) => {
      const out = sanitize(`<p><a href="https://example.com/">${image}</a></p>`)

      expect(out).not.toContain('<a')
      expect(out).toContain('<img src="/media/x.png"')
    })

    it('does not count an aria-labelledby that points at nothing, or at an element with no text', () => {
      const out = sanitize(
        '<p>a<a href="https://example.com/a" aria-labelledby="missing"></a>'
        + '<a href="https://example.com/b" aria-labelledby="blank"></a>'
        + '<span id="blank"> </span>b</p>',
      )

      expect(out).not.toContain('<a')
    })

    it('does not count text or an image that is hidden from assistive technology', () => {
      const out = sanitize(
        '<p>a<a href="https://example.com/a"><span aria-hidden="true">icon text</span></a>'
        + '<a href="https://example.com/b"><img src="/media/x.png" alt="x" aria-hidden="true"></a>b</p>',
      )

      expect(out).not.toContain('<a')
    })

    it('keeps the target of an empty link that has an href as a span with its id', () => {
      const out = sanitize('<p><a href="#t">go</a></p><h2><a id="t" href="https://example.com/"></a>Title</h2>')

      expect(out).toBe('<p><a href="#t">go</a></p><h2><span id="t"></span>Title</h2>')
    })

    it('keeps the target of an in-page link as a place that jumps there, not as a link', () => {
      // Word's table of contents: `#_Toc1` points at an empty `<a id>`; the
      // legacy form is `<a name>`. Neither has an href, so neither is a link.
      const out = sanitize(
        '<p><a href="#_Toc1">Intro</a> <a href="#top">Top</a></p>'
        + '<h2><a id="_Toc1"></a>Intro</h2><p><a name="top">Start</a></p>',
      )

      expect(out).toBe(
        '<p><a href="#_Toc1">Intro</a> <a href="#top">Top</a></p>'
        + '<h2><span id="_Toc1"></span>Intro</h2><p><span id="top">Start</span></p>',
      )
    })

    it('still sanitises what an unwrapped link held', () => {
      expect(sanitize('<p><a><img src="x" onerror="alert(1)"><script>alert(1)</script>text</a></p>'))
        .toBe('<p><img src="x">text</p>')
    })
  })

  it('leaves the other callers of the DOMPurify singleton untouched', () => {
    // The TOTP QR code goes through DOMPurify directly.
    sanitize('<p style="font-family: Roboto">x</p>')

    expect(DOMPurify.sanitize('<p class="MsoNormal" style="font-family: Roboto">x</p>'))
      .toBe('<p class="MsoNormal" style="font-family: Roboto">x</p>')
  })

  it('returns an empty string for empty input', () => {
    expect(sanitize('')).toBe('')
    expect(sanitize(null)).toBe('')
    expect(sanitize(undefined)).toBe('')
  })
})

describe('sanitizeRichHtml: embed facades', () => {
  /** The sanitised HTML in a detached element, to query like a page. */
  function render(html: string) {
    const document = new Window().document
    const root = document.createElement('div')
    root.innerHTML = sanitizeRichHtml(html, OPTIONS)
    return root
  }

  // As the store's editor saves a YouTube Short (measured on webside.gr).
  const SHORT
    = '<p style="text-align: center;"><iframe title="YouTube video player" '
      + 'src="https://www.youtube.com/embed/eIiZ-JHL5aw?feature=shared" width="315" height="560" '
      + 'frameborder="0" allowfullscreen="allowfullscreen"></iframe></p>'

  it('replaces the iframe with a named play button: no player, no YouTube frame', () => {
    const root = render(SHORT)

    expect(root.querySelector('iframe')).toBeNull()
    const button = root.querySelector('button')
    expect(button?.getAttribute('type')).toBe('button')
    expect(button?.getAttribute('aria-label')).toBe(VIDEO_TEXTS.play)
    expect(button?.dataset.embedSrc).toBe('https://www.youtube-nocookie.com/embed/eIiZ-JHL5aw?autoplay=1')
    expect(button?.dataset.embedTitle).toBe('YouTube video player')
  })

  it('gives the facade the iframe\'s box and the video\'s poster', () => {
    const style = render(SHORT).querySelector('button')?.getAttribute('style')

    expect(style).toContain('--embed-w: 315px')
    expect(style).toContain('--embed-ratio: 315 / 560')
    expect(style).toContain('url("https://assets.example.gr/media_stream-image/youtube/eIiZ-JHL5aw/720/1280/cover/center/transparent/0/80.webp")')
  })

  // A portrait box (a Short's) filled with a landscape picture blows it up.
  it('marks a portrait embed, so a renderer that sizes videos 16:9 leaves it out', () => {
    expect(render(SHORT).querySelector('.embed-facade')?.classList.contains('embed-portrait')).toBe(true)
    expect(render('<iframe src="https://www.youtube.com/embed/eIiZ-JHL5aw" width="560" height="315"></iframe>').querySelector('.embed-facade')?.classList.contains('embed-portrait')).toBe(false)
  })

  it.each([
    ['a landscape box', 'width="560" height="315"', '1280/720'],
    ['no size, the browser\'s 300 by 150', '', '1280/720'],
    ['a square box', 'width="400" height="400"', '1280/720'],
    ['a portrait box', 'width="315" height="560"', '720/1280'],
    ['a portrait box sized in the style', 'width="560" height="315" style="width: 315px; height: 560px"', '720/1280'],
    ['a percentage width, whose box is as wide as its column', 'width="100%" height="560"', '1280/720'],
    ['a percentage height, which takes 16:9', 'width="100" height="100%"', '1280/720'],
    ['an authored portrait proportion', 'width="315" height="560" style="width: 100%; aspect-ratio: 9/16; height: auto"', '720/1280'],
    ['an authored landscape proportion over a tall box', 'width="315" height="560" style="aspect-ratio: 16 / 9"', '1280/720'],
    ['a proportion that is not a number', 'width="315" height="560" style="aspect-ratio: auto"', '720/1280'],
  ])('asks for a poster shaped like %s', (_, attributes, size) => {
    const facade = render(`<iframe src="https://www.youtube.com/embed/eIiZ-JHL5aw" ${attributes}></iframe>`).querySelector('.embed-facade')

    expect(facade?.getAttribute('style')).toContain(`/youtube/eIiZ-JHL5aw/${size}/cover/center/transparent/0/80.webp`)
  })

  // `.rich-embed` narrows the box to its column and keeps the proportion; only a
  // percentage width has none to keep.
  it.each([
    ['a box in pixels', 'width="560" height="315"', ['--embed-w: 560px', '--embed-ratio: 560 / 315']],
    ['no size, the browser\'s 300 by 150', '', ['--embed-ratio: 300 / 150']],
    ['a width alone', 'width="600"', ['--embed-w: 600px', '--embed-ratio: 600 / 150']],
    ['a height alone', 'height="400"', ['--embed-ratio: 300 / 400']],
    ['a percentage width', 'width="100%" height="315"', ['--embed-w: 100%', '--embed-h: 315px']],
    ['a percentage height', 'width="560" height="100%"', ['--embed-w: 560px', '--embed-h: 100%', '--embed-ratio: 16 / 9']],
    ['a percentage of each', 'width="100%" height="50%"', ['--embed-w: 100%', '--embed-h: 50%', '--embed-ratio: 16 / 9']],
    ['a percentage height in the style, over a height in pixels', 'width="560" height="315" style="height: 100% !important"', ['--embed-w: 560px', '--embed-ratio: 16 / 9', 'height: 100% !important']],
    ['sizes in the style, over the attributes', 'width="560" height="315" style="width: 800px; HEIGHT: 450px; margin: 0"', ['--embed-w: 800px', '--embed-ratio: 800 / 450', 'margin: 0']],
    ['a size in another unit, left as written', 'style="width: 40em"', ['--embed-ratio: 300 / 150', 'width: 40em']],
    // Vimeo's responsive embed code: the frame fills a box padded to the video's proportion.
    // A share of a box nothing sized is no height, so the proportion holds it up.
    ['a percentage height in the style, left as written', 'style="position:absolute;top:0;left:0;width:100%;height:100%"', ['--embed-w: 100%', '--embed-ratio: 16 / 9', 'position:absolute', 'top:0', 'left:0', 'height:100%']],
  ])('sizes the facade from %s', (_, attributes, declarations) => {
    const style = render(`<iframe src="https://player.vimeo.com/video/76979871" ${attributes}></iframe>`)
      .querySelector('button')?.getAttribute('style')

    expect(style?.split('; ')).toEqual(declarations)
  })

  it('keeps the author\'s own style and class on the facade', () => {
    const button = render(
      '<iframe class="aligncenter" style="display: table; margin-left: auto; margin-right: auto;" '
      + 'src="https://www.youtube.com/embed/vrd010OWYBg" width="315" height="560"></iframe>',
    ).querySelector('button')

    expect(button?.getAttribute('style')).toContain('display: table; margin-left: auto; margin-right: auto')
    expect(button?.classList.contains('aligncenter')).toBe(true)
    expect(button?.classList.contains('rich-embed')).toBe(true)
  })

  it('treats a privacy-enhanced embed the same way', () => {
    const root = render('<iframe src="https://www.youtube-nocookie.com/embed/frC_MO1lVaE"></iframe>')

    expect(root.querySelector('iframe')).toBeNull()
    expect(root.querySelector('button')?.dataset.embedSrc).toBe('https://www.youtube-nocookie.com/embed/frC_MO1lVaE?autoplay=1')
  })

  it('carries the start time, from `start` or a share link\'s `t`', () => {
    expect(render('<iframe src="https://www.youtube.com/embed/frC_MO1lVaE?start=42"></iframe>')
      .querySelector('button')?.dataset.embedSrc).toContain('start=42')
    expect(render('<iframe src="https://www.youtube.com/embed/frC_MO1lVaE?t=1m5s"></iframe>')
      .querySelector('button')?.dataset.embedSrc).toContain('start=65')
    expect(render('<iframe src="https://www.youtube.com/embed/frC_MO1lVaE"></iframe>')
      .querySelector('button')?.dataset.embedSrc).not.toContain('start=')
  })

  it('gives a Vimeo embed a plain facade, keeping its box', () => {
    const root = render('<iframe src="https://player.vimeo.com/video/76979871" width="640" height="360"></iframe>')
    const button = root.querySelector('button')

    expect(root.querySelector('iframe')).toBeNull()
    expect(button?.dataset.embedSrc).toBe('https://player.vimeo.com/video/76979871?autoplay=1')
    expect(button?.getAttribute('style')).toContain('--embed-ratio: 640 / 360')
    expect(button?.getAttribute('style')).not.toContain('background-image')
  })

  it('still strips a look-alike host instead of building a facade for it', () => {
    const root = render('<iframe src="https://youtube.com.evil.example/embed/eIiZ-JHL5aw"></iframe>')

    expect(root.querySelector('iframe')).toBeNull()
    expect(root.querySelector('button')).toBeNull()
  })

  it('escapes the author\'s title and style rather than letting them out of their attribute', () => {
    const root = render(
      '<iframe src="https://www.youtube.com/embed/eIiZ-JHL5aw" '
      + 'title="&quot;><img src=x onerror=alert(1)>" '
      + 'style="color: red&quot;><script>alert(2)</script>"></iframe>',
    )

    expect(root.querySelectorAll('img, script')).toHaveLength(0)
    expect(root.querySelector('button')?.dataset.embedTitle).toBe('"><img src=x onerror=alert(1)>')
  })
})

describe('sanitizeRichHtml: the line under a player', () => {
  function render(html: string) {
    const root = new Window().document.createElement('div')
    root.innerHTML = sanitizeRichHtml(html, OPTIONS)
    return root
  }

  const frame = (id: string) => `<p><iframe src="https://www.youtube.com/embed/${id}"></iframe></p>`

  it('says it plays from YouTube, linking the terms and the privacy policy', () => {
    const root = render(frame('AAAAAAAAAAA'))
    const line = root.querySelector('.embed-terms')

    expect(line?.textContent).toBe('Το βίντεο παίζει από το YouTube. Ισχύουν οι Όροι Παροχής Υπηρεσιών του YouTube και η Πολιτική Απορρήτου της Google.')
    expect([...line!.querySelectorAll('a')].map(link => [link.textContent, link.getAttribute('href'), link.getAttribute('target'), link.getAttribute('rel')])).toEqual([
      ['Όροι Παροχής Υπηρεσιών του YouTube', 'https://www.youtube.com/t/terms', '_blank', 'noopener noreferrer'],
      ['Πολιτική Απορρήτου της Google', 'https://policies.google.com/privacy', '_blank', 'noopener noreferrer'],
    ])
  })

  it('is the description of its own play button, a span that stays inside the paragraph', () => {
    const root = render(`${frame('AAAAAAAAAAA')}${frame('AAAAAAAAAAA')}`)
    const paragraphs = [...root.querySelectorAll('p')]
    const ids = paragraphs.map(paragraph => paragraph.querySelector('.embed-terms')?.id)

    expect(paragraphs).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
    expect(paragraphs.map(paragraph => paragraph.querySelector('button')?.getAttribute('aria-describedby'))).toEqual(ids)
    expect(paragraphs.map(paragraph => paragraph.querySelector('.embed-terms')?.tagName)).toEqual(['SPAN', 'SPAN'])
  })

  it('gives two bodies that embed one video ids of their own', () => {
    const id = (html: string) => render(html).querySelector('.embed-terms')?.id

    expect(id(frame('AAAAAAAAAAA'))).not.toBe(id(`<p>α</p>${frame('AAAAAAAAAAA')}`))
  })

  it('is not added under a player of another host', () => {
    const root = render('<iframe src="https://player.vimeo.com/video/76979871"></iframe>')

    expect(root.querySelector('button')?.hasAttribute('aria-describedby')).toBe(false)
    expect(root.querySelector('.embed-terms, .embed-external')).toBeNull()
  })

  it('leaves a player without the line of a video that opens on YouTube', () => {
    expect(render(frame('AAAAAAAAAAA')).querySelector('.embed-external')).toBeNull()
  })
})

describe('sanitizeRichHtml: a YouTube video that may not play in the page', () => {
  const ID = 'eIiZ-JHL5aw'
  const VIDEO = `<p><iframe title="Βίντεο" src="https://www.youtube.com/embed/${ID}" width="315" height="560"></iframe></p>`

  function render(html: string, options: Partial<typeof OPTIONS> | object = {}) {
    const root = new Window().document.createElement('div')
    root.innerHTML = sanitizeRichHtml(html, { ...OPTIONS, ...options })
    return root
  }

  it.each([
    ['Made For Kids', [{ videoId: ID, madeForKids: true }]],
    ['not known', [{ videoId: ID, madeForKids: null }]],
    ['not listed', [{ videoId: 'AAAAAAAAAAA', madeForKids: false }]],
    ['listed nowhere', []],
  ])('links a video that is %s to YouTube, and embeds nothing', (_, embeddedVideos) => {
    const root = render(VIDEO, { embeddedVideos })
    const link = root.querySelector('a.embed-facade')

    expect(root.querySelectorAll('iframe, button, [data-embed-src], .embed-terms, .embed-note')).toHaveLength(0)
    expect(link?.getAttribute('href')).toBe(`https://www.youtube.com/watch?v=${ID}`)
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer')
    expect(link?.getAttribute('aria-label')).toBe(VIDEO_TEXTS.watch)
    // Under the poster, for the eye: the link's name already says it.
    const line = root.querySelector('.embed-external')
    expect(line?.textContent).toBe(VIDEO_TEXTS.external)
    expect(line?.getAttribute('aria-hidden')).toBe('true')
    // The poster is still the store's own, from its media service.
    expect(link?.getAttribute('style')).toContain(`url("https://assets.example.gr/media_stream-image/youtube/${ID}/720/1280/`)
    expect(link?.getAttribute('style')).toContain('--embed-w: 315px')
  })

  it.each([
    ['from where the embed starts', `https://www.youtube.com/embed/${ID}?start=42`, `https://www.youtube.com/watch?v=${ID}&t=42s`],
    ['the playlist', 'https://www.youtube-nocookie.com/embed/videoseries?list=PL123', 'https://www.youtube.com/playlist?list=PL123'],
    ['the same address on youtube.com', 'https://www.youtube-nocookie.com/embed?listType=user_uploads&list=store', 'https://www.youtube.com/embed?listType=user_uploads&list=store'],
  ])('links %s', (_, src, href) => {
    const root = render(`<iframe src="${src}"></iframe>`, { embeddedVideos: [] })

    expect(root.querySelector('button')).toBeNull()
    expect(root.querySelector('a')?.getAttribute('href')).toBe(href)
  })

  it.each([
    ['Made For Kids', [{ videoId: ID, madeForKids: true }], 'παιδικό'],
    ['not known', [{ videoId: ID, madeForKids: null }], 'άγνωστο'],
    ['not listed', [], 'άγνωστο'],
  ])('tells the editor why a video that is %s opens there', (_, embeddedVideos, why) => {
    const root = render(VIDEO, { embeddedVideos, videoTexts: { ...VIDEO_TEXTS, editor: { madeForKids: 'παιδικό', unknown: 'άγνωστο' } } })
    const note = root.querySelector('.embed-note')

    expect(note?.textContent).toBe(why)
    expect(root.querySelector('a.embed-facade')?.getAttribute('aria-describedby')).toBe(note?.id)
  })

  it('tells the editor nothing about a video that plays', () => {
    const root = render(VIDEO, { videoTexts: { ...VIDEO_TEXTS, editor: { madeForKids: 'παιδικό', unknown: 'άγνωστο' } } })

    expect(root.querySelector('.embed-note')).toBeNull()
  })
})

// The embed codes that keep a video's proportion in any column lay the frame
// over a box they size: a facade laid there must not cover its lines.
describe('sanitizeRichHtml: a video in a responsive wrapper', () => {
  const WRAPPERS = [
    ['padded at the top', 'padding:56.25% 0 0 0;position:relative'],
    ['padded at the bottom, with no height', 'position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden'],
    ['of a 16:9 proportion', 'aspect-ratio:16/9;position:relative'],
  ] as const
  const FILL = 'position:absolute;top:0;left:0;width:100%;height:100%'
  const FACADES = [
    ['a player', false, 'button', '.embed-terms'],
    ['a link to YouTube', true, 'a', '.embed-external'],
  ] as const

  function render(html: string, madeForKids: boolean) {
    const root = new Window().document.createElement('div')
    root.innerHTML = sanitizeRichHtml(html, { ...OPTIONS, embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids }] })
    return root
  }

  const frame = (style: string) => `<iframe src="https://www.youtube.com/embed/AAAAAAAAAAA" style="${style}"></iframe>`

  describe.each(FACADES)('%s', (_, madeForKids, tag, line) => {
    it.each(WRAPPERS)('keeps its line after a wrapper %s', (_wrapper, style) => {
      const root = render(`<div style="max-width:560px"><div style="${style}"><span>${frame(FILL)}</span></div></div>`, madeForKids)
      // The first positioned box in the document: the facade comes after it.
      const wrapper = root.querySelector('[style*="position"]')!

      expect(wrapper.querySelector(`${tag}.embed-facade`)).not.toBeNull()
      expect(wrapper.querySelector('.embed-terms, .embed-external')).toBeNull()
      expect(wrapper.nextElementSibling?.matches(line)).toBe(true)
    })
  })

  const PADDED = 'position:relative;padding-top:56.25%'

  it.each([
    ['a frame filling a box that is itself out of the flow', `<div style="${PADDED}"><div style="${FILL}">${frame(FILL)}</div></div>`],
    ['a frame in the flow of a box out of the flow', `<div style="${PADDED}"><div style="${FILL}">${frame('width:100%;height:100%')}</div></div>`],
  ])('keeps the line after the box in the flow around %s', (_, html) => {
    const root = render(html, false)
    const wrapper = root.firstElementChild!

    expect(wrapper.querySelector('.embed-terms')).toBeNull()
    expect(wrapper.nextElementSibling?.matches('.embed-terms')).toBe(true)
  })

  it.each([
    ['a frame in the flow of a positioned box', `<div style="position:relative">${frame('width:100%')}</div>`],
    ['a frame out of the flow with no positioned box around it', `<div>${frame(FILL)}</div>`],
  ])('leaves the line beside %s', (_, html) => {
    const root = render(html, false)

    expect(root.querySelector('.embed-facade')?.nextElementSibling?.matches('.embed-terms')).toBe(true)
  })

  it('keeps the button described by the line it moved', () => {
    const root = render(`<div style="position:relative">${frame(FILL)}</div>`, false)

    expect(root.querySelector('button')?.getAttribute('aria-describedby')).toBe(root.querySelector('.embed-terms')?.id)
  })
})

describe('sanitizeRichHtml: a facade written by hand', () => {
  // The press plays any facade that carries `data-embed-src`, so only the
  // sanitiser may set it: an authored one would skip the Made For Kids check.
  it('keeps no address to play', () => {
    const html = sanitizeRichHtml('<button class="embed-facade" data-embed-src="https://www.youtube-nocookie.com/embed/eIiZ-JHL5aw?autoplay=1">x</button>', OPTIONS)

    expect(html).toContain('embed-facade')
    expect(html).not.toContain('data-embed-src')
  })
})

describe('transformHtmlImages', () => {
  const config = {
    mediaStreamOrigin: 'https://assets.example.gr',
    mediaStreamPath: '/media_stream-image',
    allowedDomains: ['https://api.example.gr'],
    maxWidth: 704,
  }
  const key = '/media/x/uploads/tinymce/a.png'
  const url = (w: number, h: number, fit: 'contain' | 'inside' = 'contain') =>
    `https://assets.example.gr/media_stream-image${key}/${w}/${h}/${fit}/entropy/transparent/0/100.avif`

  it('bounds an image with no dimensions to the column, width only, with no 2x candidate', () => {
    const out = transformHtmlImages(`<img src="https://api.example.gr${key}">`, config)

    // `inside`: the width is a bound and the source keeps its own aspect.
    // `contain` with one axis padded a narrower source out to the bound.
    expect(out).toContain(`src="${url(704, 0, 'inside')}"`)
    // No authored width to fix its rendered size: a source narrower than
    // the bound would come back identical for "2x" and draw at half size.
    expect(out).not.toContain('srcset=')
    expect(out).not.toContain('sizes=')
    expect(out).not.toContain('/0/0/')
    expect(out).not.toMatch(/\swidth=/)
  })

  it('caps an authored width at the bound and keeps the authored aspect', () => {
    const out = transformHtmlImages(
      `<img src="https://api.example.gr${key}" width="1408" height="704">`,
      config,
    )

    expect(out).toContain(`src="${url(704, 352)}"`)
    expect(out).toContain(`${url(1408, 704)} 1408w`)
    // The author's own attributes are left as written
    expect(out).toContain('width="1408"')
    expect(out).toContain('height="704"')
  })

  describe('with the real size the API records (data-natural-width / data-natural-height)', () => {
    const natural = (w: number, h: number) => `data-natural-width="${w}" data-natural-height="${h}"`

    it('keeps the percentage layout of the author, offers 1x and 2x of the column and reserves the aspect', () => {
      const out = transformHtmlImages(
        `<img src="https://api.example.gr${key}" width="100%" height="100%" ${natural(1600, 1200)}>`,
        config,
      )

      expect(out).toContain(`src="${url(704, 0, 'inside')}"`)
      expect(out).toContain(`${url(704, 0, 'inside')} 704w`)
      expect(out).toContain(`${url(1408, 0, 'inside')} 1408w`)
      expect(out).toContain('sizes="auto, (max-width: 704px) 100vw, 704px"')
      // The layout stays as authored; a percentage height is dropped as before.
      expect(out).toContain('width="100%"')
      expect(out).not.toMatch(/\sheight=/)
      expect(out).toContain('style="aspect-ratio: 1600 / 1200"')
      expect(out).toContain(natural(1600, 1200))
    })

    it('never asks for more than the file has', () => {
      const out = transformHtmlImages(
        `<img src="https://api.example.gr${key}" width="100%" ${natural(900, 600)}>`,
        config,
      )

      expect(out).toContain(`${url(704, 0, 'inside')} 704w`)
      expect(out).toContain(`${url(900, 0, 'inside')} 900w`)
      expect(out).not.toContain('1408w')
    })

    it('offers one candidate for a file narrower than the column', () => {
      const out = transformHtmlImages(`<img src="https://api.example.gr${key}" ${natural(400, 300)}>`, config)

      expect(out.match(/\d+w/g)).toEqual(['400w'])
    })

    it('appends the aspect to an existing style', () => {
      const out = transformHtmlImages(`<img src="https://api.example.gr${key}" style="border: 1px solid" ${natural(800, 400)}>`, config)

      expect(out).toContain('style="border: 1px solid; aspect-ratio: 800 / 400"')
    })

    it('keeps an aspect-ratio the author wrote', () => {
      const out = transformHtmlImages(`<img src="https://api.example.gr${key}" style="aspect-ratio: 1 / 1; object-fit: cover" ${natural(800, 400)}>`, config)

      expect(out).toContain('style="aspect-ratio: 1 / 1; object-fit: cover"')
      expect(out).not.toContain('800 / 400')
    })

    it('leads sizes with auto only where the layout fixes the width', () => {
      // `auto` swaps in a 300px fallback size, which only an authored width overrides.
      const percent = transformHtmlImages(`<img src="https://api.example.gr${key}" width="100%" ${natural(1600, 800)}>`, config)
      const pixels = transformHtmlImages(`<img src="https://api.example.gr${key}" width="300" height="150" ${natural(900, 450)}>`, config)
      const none = transformHtmlImages(`<img src="https://api.example.gr${key}" ${natural(1600, 800)}>`, config)

      expect(percent).toContain('sizes="auto, (max-width: 704px) 100vw, 704px"')
      expect(pixels).toContain('sizes="auto, (max-width: 300px) 100vw, 300px"')
      expect(none).toContain('sizes="(max-width: 704px) 100vw, 704px"')
      expect(none).not.toContain('auto')
    })

    it('sizes an image with no authored width by its natural width, up to the column', () => {
      const out = transformHtmlImages(`<img src="https://api.example.gr${key}" ${natural(400, 300)}>`, config)

      expect(out).toContain('sizes="(max-width: 400px) 100vw, 400px"')
    })

    it('leaves the aspect to authored pixel dimensions', () => {
      const out = transformHtmlImages(`<img src="https://api.example.gr${key}" width="300" height="150" ${natural(900, 450)}>`, config)

      expect(out).not.toContain('aspect-ratio')
    })

    it('renders an image without a recorded size as before', () => {
      const out = transformHtmlImages(`<img src="https://api.example.gr${key}" width="100%">`, config)

      expect(out).not.toContain('srcset=')
      expect(out).not.toContain('aspect-ratio')
    })
  })

  it('requests a smaller authored width as written', () => {
    const out = transformHtmlImages(
      `<img src="https://api.example.gr${key}" width="300" height="150">`,
      config,
    )

    expect(out).toContain(`src="${url(300, 150)}"`)
    expect(out).toContain(`${url(600, 300)} 600w`)
    expect(out).toContain('sizes="auto, (max-width: 300px) 100vw, 300px"')
  })

  it('lets the layout pick the candidate only for a lazy image', () => {
    // A two-column gallery draws a 352px image in a 176px column; only
    // `auto` reaches the real width, and a browser honours it on a lazy
    // image alone, so an eager one keeps the declared list.
    const tag = (loading: string) =>
      transformHtmlImages(`<img src="https://api.example.gr${key}" width="352" height="198" loading="${loading}">`, config)

    expect(tag('lazy')).toContain('sizes="auto, (max-width: 352px) 100vw, 352px"')
    expect(tag('eager')).toContain('sizes="(max-width: 352px) 100vw, 352px"')
  })

  it('keeps a percentage width, draws it across that share of the column and replaces an editor srcset', () => {
    const out = transformHtmlImages(
      `<img src="https://api.example.gr${key}" width="100%" srcset="/x.png 2x" sizes="50vw">`,
      config,
    )

    // As the editor shows it: the attribute sets the CSS width
    expect(out).toContain('width="100%"')
    expect(out).not.toContain('/x.png')
    expect(out).not.toContain('50vw')
    expect(out).toContain(`src="${url(704, 0, 'inside')}"`)
    // sizes cannot name the column, so a 2x candidate would be fetched at
    // twice the page frame on every retina screen
    expect(out).not.toContain('srcset=')
  })

  it('requests a percentage width at that share of the bound, capped at the full column', () => {
    const half = transformHtmlImages(`<img src="https://api.example.gr${key}" width="50%">`, config)
    const over = transformHtmlImages(`<img src="https://api.example.gr${key}" width="150%">`, config)

    expect(half).toContain(`src="${url(352, 0, 'inside')}"`)
    expect(half).toContain('width="50%"')
    expect(over).toContain(`src="${url(704, 0, 'inside')}"`)
  })

  it('drops a width that is neither pixels nor a percentage, and a percentage height', () => {
    const out = transformHtmlImages(`<img src="https://api.example.gr${key}" width="20em" height="100%">`, config)

    expect(out).not.toMatch(/\swidth=/)
    expect(out).not.toMatch(/\sheight=/)
    expect(out).toContain(`src="${url(704, 0, 'inside')}"`)
  })

  it('bounds an authored width without a height, keeping the source aspect', () => {
    const out = transformHtmlImages(`<img src="https://api.example.gr${key}" width="300">`, config)

    expect(out).toContain(`src="${url(300, 0, 'inside')}"`)
    expect(out).toContain(`${url(600, 0, 'inside')} 600w`)
  })

  it('defaults the bound to the page content frame', () => {
    const { maxWidth: _unset, ...withoutBound } = config
    // webside's product descriptions: TinyMCE images saved with width="100%"
    const out = transformHtmlImages(`<img src="https://api.example.gr${key}" width="100%" height="100%">`, withoutBound)

    expect(out).toContain(`/${PAGE_CONTENT_MAX_WIDTH}/0/inside/`)
    expect(out).toContain('width="100%"')
    expect(out).not.toMatch(/\sheight=/)
  })

  it('leaves images it does not own untouched', () => {
    const external = '<img src="https://elsewhere.example/a.png" width="900">'
    const svg = `<img src="https://api.example.gr/media/logo.svg">`
    const data = '<img src="data:image/png;base64,AAAA">'
    const optimized = `<img src="https://assets.example.gr/media_stream-image${key}/704/0/contain/entropy/transparent/0/100.avif">`

    for (const tag of [external, svg, data, optimized]) {
      expect(transformHtmlImages(tag, config)).toBe(tag)
    }
  })
})

describe('sanitizeRichHtml: images that open large', () => {
  const zoomLabel = (alt: string) => (alt ? `Μεγέθυνση εικόνας: ${alt}` : 'Μεγέθυνση εικόνας')
  const images = (html: string, imageZoomLabel: ((alt: string) => string) | null) => {
    const root = new Window().document.createElement('div')
    root.innerHTML = sanitizeRichHtml(html, { ...OPTIONS, imageZoomLabel })
    return [...root.querySelectorAll('img')].map(image => ({
      src: image.getAttribute('src'),
      tabindex: image.getAttribute('tabindex'),
      role: image.getAttribute('role'),
      haspopup: image.getAttribute('aria-haspopup'),
      label: image.getAttribute('aria-label'),
    }))
  }
  const HTML = '<p><img src="/media/a.png" alt=" Ο κήπος "><img src="/media/b.png"></p>'
    + '<a href="/x"><img src="/media/c.png" alt="linked"></a><img alt="no source">'

  it('makes each unlinked image with a source a named button that opens a dialog', () => {
    expect(images(HTML, zoomLabel)).toEqual([
      { src: '/media/a.png', tabindex: '0', role: 'button', haspopup: 'dialog', label: 'Μεγέθυνση εικόνας: Ο κήπος' },
      { src: '/media/b.png', tabindex: '0', role: 'button', haspopup: 'dialog', label: 'Μεγέθυνση εικόνας' },
      { src: '/media/c.png', tabindex: null, role: null, haspopup: null, label: null },
      { src: null, tabindex: null, role: null, haspopup: null, label: null },
    ])
  })

  it('leaves every image as it is without a label', () => {
    expect(images(HTML, null).map(({ tabindex, role, haspopup, label }) => [tabindex, role, haspopup, label]))
      .toEqual(Array.from({ length: 4 }, () => [null, null, null, null]))
  })
})

describe('sanitizeRichHtml: tables', () => {
  it('puts each table in a named box the keyboard reaches, where it scrolls', () => {
    const table = '<table><tbody><tr><td>α</td></tr></tbody></table>'

    const out = sanitizeRichHtml(`<p>Πριν</p>${table}${table}`, OPTIONS)

    const actual = new Window().document.createElement('div')
    actual.innerHTML = out
    expect(actual.children).toHaveLength(3)
    for (const wrapper of [...actual.children].slice(1)) {
      expect(wrapper.getAttribute('class')).toBe('rich-table')
      expect(wrapper.getAttribute('tabindex')).toBe('0')
      expect(wrapper.getAttribute('role')).toBe('group')
      expect(wrapper.getAttribute('aria-label')).toBe('Πίνακας')
      expect(wrapper.innerHTML).toBe(table)
    }
  })
})

describe('sanitizeRichHtml: open first FAQ accordion', () => {
  const accordion = (question: string, answer: string, cls = 'mce-accordion') =>
    `<details class="${cls}"><summary>${question}</summary><p>${answer}</p></details>`

  const openStates = (html: string, openFirstFaq: boolean) => {
    const root = new Window().document.createElement('div')
    root.innerHTML = sanitizeRichHtml(html, { ...OPTIONS, openFirstFaq })
    return [...root.querySelectorAll('details')].map(el => el.hasAttribute('open'))
  }

  const TWO_FAQS = `${accordion('Πρώτη ερώτηση;', 'Πρώτη απάντηση.')}${accordion('Δεύτερη ερώτηση;', 'Δεύτερη απάντηση.')}`

  it('opens only the first details.mce-accordion when on and leaves the second closed', () => {
    expect(openStates(TWO_FAQS, true)).toEqual([true, false])
  })

  it('skips a plain details element without mce-accordion and opens the first mce-accordion', () => {
    const html = '<details><summary>Σημείωση</summary><p>Κείμενο</p></details>' + TWO_FAQS
    expect(openStates(html, true)).toEqual([false, true, false])
  })

  it('leaves a body with no FAQ accordion unchanged when on', () => {
    const html = '<p>Κείμενο χωρίς συχνές ερωτήσεις.</p>'
    expect(sanitizeRichHtml(html, { ...OPTIONS, openFirstFaq: true })).toBe(html)
  })

  it('leaves every accordion closed when off', () => {
    expect(openStates(TWO_FAQS, false)).toEqual([false, false])
  })

  it('leaves faqFromHtml unaffected when the first accordion is opened', () => {
    const opened = sanitizeRichHtml(TWO_FAQS, { ...OPTIONS, openFirstFaq: true })
    expect(faqFromHtml(opened)).toEqual([
      { question: 'Πρώτη ερώτηση;', answer: 'Πρώτη απάντηση.' },
      { question: 'Δεύτερη ερώτηση;', answer: 'Δεύτερη απάντηση.' },
    ])
    expect(faqFromHtml(opened)).toEqual(faqFromHtml(TWO_FAQS))
  })
})

describe('youTubeVideoIds', () => {
  const frame = (src: string) => `<iframe src="${src}" width="560" height="315"></iframe>`

  /** The videos whose facade `sanitizeRichHtml` really draws. */
  const facades = (html: string) => [...sanitizeRichHtml(html, OPTIONS).matchAll(/\/youtube\/([\w-]{11})/g)]
    .map(match => match[1])

  it('reads no id for a video that opens on YouTube', () => {
    const html = `${frame('https://www.youtube.com/embed/AAAAAAAAAAA')}${frame('https://www.youtube.com/embed/BBBBBBBBBBB')}${frame('https://www.youtube.com/embed/CCCCCCCCCCC')}`

    expect([...youTubeVideoIds(html, [
      { videoId: 'AAAAAAAAAAA', madeForKids: false },
      { videoId: 'BBBBBBBBBBB', madeForKids: true },
      { videoId: 'CCCCCCCCCCC', madeForKids: null },
    ])]).toEqual(['AAAAAAAAAAA'])
  })

  it.each([
    ['both YouTube hosts, once each', `${frame('https://www.youtube.com/embed/AAAAAAAAAAA?start=5')}<p>x</p>${frame('https://www.youtube-nocookie.com/embed/BBBBBBBBBBB')}${frame('https://www.youtube.com/embed/AAAAAAAAAAA')}`, ['AAAAAAAAAAA', 'BBBBBBBBBBB']],
    ['no player of another host, playlist or watch page', `${frame('https://player.vimeo.com/video/1')}${frame('https://www.youtube.com/embed/videoseries?list=PL1')}${frame('https://youtube.com.evil.example/embed/AAAAAAAAAAA')}<a href="https://www.youtube.com/watch?v=AAAAAAAAAAA">v</a>`, []],
    ['nothing inside a slot marker or a comment', `<div data-builder-slot="blog-post-middle">${frame('https://www.youtube.com/embed/AAAAAAAAAAA')}</div><!-- ${frame('https://www.youtube.com/embed/BBBBBBBBBBB')} -->${frame('https://www.youtube.com/embed/CCCCCCCCCCC')}`, ['CCCCCCCCCCC']],
    // HTML ignores the slash of a `<div/>`, so the marker stays open over the player.
    ['nothing a self-closed slot marker holds open', `<div data-builder-slot="blog-post-middle"/>${frame('https://www.youtube.com/embed/AAAAAAAAAAA')}`, []],
    ['a player after a marker holding a self-closed SVG element', `<div data-builder-slot="blog-post-middle"><svg><path/></svg></div>${frame('https://www.youtube.com/embed/AAAAAAAAAAA')}`, ['AAAAAAAAAAA']],
    ['an id written with character references', frame('https://www.youtube.com/embed/AAAAAAAAAA&#65;'), ['AAAAAAAAAAA']],
  ])('reads %s, the videos the drawn page has a facade for', (_case, html, ids) => {
    expect([...youTubeVideoIds(html, PLAYABLE)]).toEqual(ids)
    expect([...new Set(facades(html))]).toEqual(ids)
  })
})

describe('hasFaqAccordion', () => {
  it('detects details.mce-accordion in raw HTML and ignores other details elements', () => {
    expect(hasFaqAccordion('<details class="mce-accordion"><summary>Q?</summary><p>A</p></details>')).toBe(true)
    expect(hasFaqAccordion('<details class="foo mce-accordion bar"><summary>Q?</summary></details>')).toBe(true)
    expect(hasFaqAccordion('<details><summary>Q?</summary><p>A</p></details>')).toBe(false)
    expect(hasFaqAccordion('<p>No accordion</p>')).toBe(false)
    expect(hasFaqAccordion('<details class="mce-accordion-item"><summary>Q?</summary></details>')).toBe(false)
  })

  // `sanitizeRichHtml` removes a slot marker with what it holds, so the page shows no FAQ there.
  it('counts no accordion inside a slot marker, and one after it', () => {
    const inMarker = '<div data-builder-slot="blog-post-middle"><div><details class="mce-accordion"><summary>Q?</summary></details></div></div>'

    expect(hasFaqAccordion(`<p>Πριν</p>${inMarker}`)).toBe(false)
    expect(hasFaqAccordion(`${inMarker}<details class="mce-accordion"><summary>Q?</summary></details>`)).toBe(true)
    // HTML ignores the slash of a `<div/>`: the accordion is inside the marker.
    expect(hasFaqAccordion('<div data-builder-slot="blog-post-middle"/><details class="mce-accordion"><summary>Q?</summary></details>')).toBe(false)
  })
})
