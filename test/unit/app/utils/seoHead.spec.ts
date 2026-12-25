import { describe, expect, it } from 'vitest'
import {
  composeMetaDescription,
  documentCanonicalLocale,
  isAddressTag,
  gateLocaleHeadByTenant,
  META_DESCRIPTION_MAX_LENGTH,
  META_DESCRIPTION_MIN_LENGTH,
  pointHeadAtDocument,
  pointHeadAtPage,
  rebaseLocaleHeadOrigins,
  videoDescription,
  withoutPriceValidUntil,
} from '~/utils/seoHead'

// What useLocaleHead({ seo: true }) emits for a page on a platform
// built with `el` (default) + `en`, as observed live on webside.gr.
const I18N_HEAD = {
  link: [
    { key: 'i18n-xd', rel: 'alternate', href: 'https://tenant.example/products', hreflang: 'x-default' },
    { key: 'i18n-alt-el', rel: 'alternate', href: 'https://tenant.example/products', hreflang: 'el' },
    { key: 'i18n-alt-el-GR', rel: 'alternate', href: 'https://tenant.example/products', hreflang: 'el-GR' },
    { key: 'i18n-alt-en', rel: 'alternate', href: 'https://tenant.example/en/products', hreflang: 'en' },
    { key: 'i18n-alt-en-US', rel: 'alternate', href: 'https://tenant.example/en/products', hreflang: 'en-US' },
    { key: 'i18n-can', rel: 'canonical', href: 'https://tenant.example/products' },
    { key: 'md', rel: 'alternate', type: 'text/markdown', href: '/products.md' },
  ],
  meta: [
    { key: 'i18n-og-url', property: 'og:url', content: 'https://tenant.example/products' },
    { key: 'i18n-og', property: 'og:locale', content: 'el_GR' },
    { key: 'i18n-og-alt-en-US', property: 'og:locale:alternate', content: 'en_US' },
  ],
}

describe('gateLocaleHeadByTenant', () => {
  it('drops every alternate for a single-language tenant', () => {
    const out = gateLocaleHeadByTenant(I18N_HEAD, ['el'])

    expect(out.link.map(l => l.key)).toEqual(['i18n-can', 'md'])
    expect(out.meta.map(m => m.key)).toEqual(['i18n-og-url', 'i18n-og'])
  })

  it('keeps each served locale once, by its bare language, plus x-default', () => {
    const out = gateLocaleHeadByTenant(I18N_HEAD, ['el', 'en'])

    expect(out.link.map(l => l.hreflang).filter(Boolean)).toEqual(['x-default', 'el', 'en'])
    expect(out.link.map(l => l.key)).toContain('i18n-can')
    expect(out.meta).toEqual(I18N_HEAD.meta)
  })

  it('never advertises a region the store did not target', () => {
    const out = gateLocaleHeadByTenant(I18N_HEAD, ['el', 'en'])

    expect(out.link.map(l => l.hreflang)).not.toContain('en-US')
    expect(out.link.map(l => l.hreflang)).not.toContain('el-GR')
  })

  it('drops only the unserved locale for a bilingual tenant', () => {
    const head = {
      link: [
        ...I18N_HEAD.link,
        { key: 'i18n-alt-de', rel: 'alternate', href: 'https://tenant.example/de/products', hreflang: 'de' },
      ],
      meta: [
        ...I18N_HEAD.meta,
        { key: 'i18n-og-alt-de-DE', property: 'og:locale:alternate', content: 'de_DE' },
      ],
    }

    const out = gateLocaleHeadByTenant(head, ['el', 'en'])

    expect(out.link.map(l => l.key)).not.toContain('i18n-alt-de')
    expect(out.link.map(l => l.key)).toContain('i18n-alt-en')
    expect(out.meta.map(m => m.key)).not.toContain('i18n-og-alt-de-DE')
    expect(out.meta.map(m => m.key)).toContain('i18n-og-alt-en-US')
  })

  it('fails open while the tenant is unresolved', () => {
    expect(gateLocaleHeadByTenant(I18N_HEAD, [])).toBe(I18N_HEAD)
  })

  it('tolerates a head without link or meta', () => {
    expect(gateLocaleHeadByTenant({ htmlAttrs: { lang: 'el-GR' } }, ['el']))
      .toEqual({ htmlAttrs: { lang: 'el-GR' } })
  })
})

const HEAD = {
  link: [
    { id: 'i18n-can', rel: 'canonical', href: 'https://platform.example/products' },
    { id: 'i18n-alt-el', rel: 'alternate', href: 'https://platform.example/products', hreflang: 'el-GR' },
    { id: 'md', rel: 'alternate', href: '/products.md' },
    { id: 'ext', rel: 'preconnect', href: 'https://fonts.gstatic.com' },
  ],
  meta: [
    { id: 'i18n-og-url', property: 'og:url', content: 'https://platform.example/products' },
    { id: 'i18n-og-loc', property: 'og:locale', content: 'el_GR' },
  ],
}

describe('documentCanonicalLocale', () => {
  it('stays on the current locale when the document exists in it', () => {
    expect(documentCanonicalLocale(['el', 'en'], 'en', 'el')).toBe('en')
  })

  it('stays on the current locale when nothing says what the document is written in', () => {
    expect(documentCanonicalLocale(undefined, 'en', 'el')).toBe('en')
    expect(documentCanonicalLocale([], 'en', 'el')).toBe('en')
  })

  it('falls back to the tenant default when the document is not in the current locale', () => {
    expect(documentCanonicalLocale(['el'], 'en', 'el')).toBe('el')
  })

  it('falls back to the first locale it exists in when the default is not among them', () => {
    expect(documentCanonicalLocale(['en'], 'el', 'de')).toBe('en')
  })
})

describe('pointHeadAtDocument', () => {
  const hrefFor = (locale: string) => `https://tenant.example/${locale}/post/7/real-slug`

  it('names the URL of the document itself in the canonical and in each alternate', () => {
    const out = pointHeadAtDocument(gateLocaleHeadByTenant(I18N_HEAD, ['el', 'en']), hrefFor, 'en')

    expect(out.link.find(l => l.rel === 'canonical')?.href).toBe(hrefFor('en'))
    expect(Object.fromEntries(out.link.filter(l => l.hreflang).map(l => [l.hreflang, l.href]))).toEqual({
      'x-default': hrefFor('el'),
      'el': hrefFor('el'),
      'en': hrefFor('en'),
    })
  })

  it('names the canonical URL in og:url, and leaves the other meta tags alone', () => {
    const out = pointHeadAtDocument(I18N_HEAD, hrefFor, 'en')

    expect(out.meta).toEqual([
      { key: 'i18n-og-url', property: 'og:url', content: hrefFor('en') },
      { key: 'i18n-og', property: 'og:locale', content: 'el_GR' },
      { key: 'i18n-og-alt-en-US', property: 'og:locale:alternate', content: 'en_US' },
    ])
  })

  it('leaves links that are neither canonical nor an hreflang alternate alone', () => {
    const out = pointHeadAtDocument(I18N_HEAD, hrefFor, 'el')

    expect(out.link.find(l => l.key === 'md')?.href).toBe('/products.md')
  })

  it('tolerates a head without links', () => {
    expect(pointHeadAtDocument({}, hrefFor, 'el')).toEqual({ link: undefined, meta: undefined })
  })
})

describe('pointHeadAtPage', () => {
  it('names page 2 in the canonical, each hreflang alternate and og:url', () => {
    const out = pointHeadAtPage(I18N_HEAD, 2)

    expect(out.link.find(l => l.rel === 'canonical')?.href).toBe('https://tenant.example/products?page=2')
    expect(Object.fromEntries(out.link.filter(l => l.hreflang).map(l => [l.hreflang, l.href]))).toEqual({
      'x-default': 'https://tenant.example/products?page=2',
      'el': 'https://tenant.example/products?page=2',
      'el-GR': 'https://tenant.example/products?page=2',
      'en': 'https://tenant.example/en/products?page=2',
      'en-US': 'https://tenant.example/en/products?page=2',
    })
    expect(out.meta.find(m => m.property === 'og:url')?.content).toBe('https://tenant.example/products?page=2')
  })

  it('leaves page 1 at the list\'s own address', () => {
    expect(pointHeadAtPage(I18N_HEAD, 1)).toEqual(I18N_HEAD)
  })

  it('strips a query the i18n head carried, keeping only the page', () => {
    const head = { link: [{ rel: 'canonical', href: 'https://tenant.example/products?utm_source=x' }], meta: [] }

    expect(pointHeadAtPage(head, 3).link[0]?.href).toBe('https://tenant.example/products?page=3')
  })

  it('leaves the links and tags that are not an address alone', () => {
    const out = pointHeadAtPage(I18N_HEAD, 2)

    expect(out.link.find(l => l.key === 'md')?.href).toBe('/products.md')
    expect(out.meta.find(m => m.property === 'og:locale')?.content).toBe('el_GR')
  })

  it('tolerates a head without links or meta', () => {
    expect(pointHeadAtPage({}, 2)).toEqual({ link: undefined, meta: undefined })
  })
})

describe('rebaseLocaleHeadOrigins', () => {
  it('rewrites only platform-origin urls onto the tenant origin', () => {
    const out = rebaseLocaleHeadOrigins(HEAD, 'https://platform.example', 'https://tenant.example')
    expect(out.link?.[0]?.href).toBe('https://tenant.example/products')
    expect(out.link?.[1]?.href).toBe('https://tenant.example/products')
    // relative + third-party hrefs untouched
    expect(out.link?.[2]?.href).toBe('/products.md')
    expect(out.link?.[3]?.href).toBe('https://fonts.gstatic.com')
    expect(out.meta?.[0]?.content).toBe('https://tenant.example/products')
    expect(out.meta?.[1]?.content).toBe('el_GR')
  })

  it('does not rewrite prefix-only host matches', () => {
    const head = { link: [{ href: 'https://platform.example.evil/x' }] }
    const out = rebaseLocaleHeadOrigins(head, 'https://platform.example', 'https://tenant.example')
    expect(out.link?.[0]?.href).toBe('https://platform.example.evil/x')
  })

  it('handles the bare origin and trailing slashes', () => {
    const head = { link: [{ href: 'https://platform.example' }, { href: 'https://platform.example/' }] }
    const out = rebaseLocaleHeadOrigins(head, 'https://platform.example/', 'https://tenant.example')
    expect(out.link?.[0]?.href).toBe('https://tenant.example')
    expect(out.link?.[1]?.href).toBe('https://tenant.example/')
  })

  it('no-ops when origins match or are missing', () => {
    expect(rebaseLocaleHeadOrigins(HEAD, 'https://platform.example', 'https://platform.example')).toBe(HEAD)
    expect(rebaseLocaleHeadOrigins(HEAD, '', 'https://tenant.example')).toBe(HEAD)
  })
})

/**
 * Search Console reports a video without a description, and Google asks for a
 * text unique to each video.
 */
describe('videoDescription', () => {
  it('keeps the video\'s own text from YouTube, whatever the article says', () => {
    expect(videoDescription({ name: 'Οδηγός', description: 'Δες πώς γίνεται.' }, 'Το άρθρο.')).toBe('Δες πώς γίνεται.')
  })

  it.each(['', ' \n '])('says what a video with the description %j is: its title and what the article is about', (description) => {
    expect(videoDescription({ name: 'Πρώτο βήμα', description }, 'Πώς φορτίζει ένα κινητό.')).toBe('Πρώτο βήμα. Πώς φορτίζει ένα κινητό.')
    expect(videoDescription({ name: 'Πόσο κρατάει;', description }, 'Πώς φορτίζει ένα κινητό.')).toBe('Πόσο κρατάει; Πώς φορτίζει ένα κινητό.')
  })

  it('is the title alone in an article without a text', () => {
    expect(videoDescription({ name: 'Πρώτο βήμα', description: '' }, undefined)).toBe('Πρώτο βήμα')
  })
})

describe('composeMetaDescription', () => {
  it('returns a lead that already fills the band untouched', () => {
    const lead = 'A'.repeat(META_DESCRIPTION_MIN_LENGTH)
    expect(composeMetaDescription([lead, 'body copy'])).toBe(lead)
  })

  it('extends a short lead with what follows instead of replacing it', () => {
    expect(composeMetaDescription(['Short strapline', 'The article opens here.']))
      .toBe('Short strapline. The article opens here.')
  })

  it('joins on the lead\'s own punctuation when it has some', () => {
    expect(composeMetaDescription(['Ends already.', 'Next sentence.']))
      .toBe('Ends already. Next sentence.')
    expect(composeMetaDescription(['Ρωτάει κάτι;', 'Και απαντά.']))
      .toBe('Ρωτάει κάτι; Και απαντά.')
  })

  it('skips empty and whitespace-only fragments', () => {
    expect(composeMetaDescription(['Lead', '', null, undefined, '   ', 'Tail']))
      .toBe('Lead. Tail')
  })

  it('collapses the whitespace inside a fragment', () => {
    expect(composeMetaDescription(['  Lead\n\ncopy  ', 'Tail']))
      .toBe('Lead copy. Tail')
  })

  it('returns undefined rather than an empty description', () => {
    expect(composeMetaDescription([])).toBeUndefined()
    expect(composeMetaDescription([null, undefined, '', '  '])).toBeUndefined()
  })

  it('truncates on a word boundary, inside the budget, with an ellipsis', () => {
    const result = composeMetaDescription(['Short lead', 'word '.repeat(80)])!

    expect(result.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX_LENGTH)
    expect(result.endsWith('…')).toBe(true)
    expect(result).not.toMatch(/\s…$/)
    // No half-word before the ellipsis.
    expect(result.slice(0, -1).split(' ').at(-1)).toBe('word')
  })

  it('hard-cuts a single word longer than the whole budget', () => {
    const result = composeMetaDescription(['x'.repeat(400)])!

    expect(result.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX_LENGTH)
    expect(result.endsWith('…')).toBe(true)
  })

  it('truncates an over-long lead that already fills the band', () => {
    const result = composeMetaDescription(['word '.repeat(60)])!

    expect(result.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX_LENGTH)
    expect(result.endsWith('…')).toBe(true)
  })

  it('lifts a real post out of the "too short" band', () => {
    // Post 2 on webside.gr: an 83-character subtitle, which is what
    // Ahrefs reported as too short on 63 of the 79 live posts.
    const subtitle
      = 'Ένας σύντομος οδηγός σχετικά με τα mAh και την συσχέτιση που έχουνε με τα powerbank'
    const body
      = 'Ειδικά αν βρίσκεσαι στην αναζήτηση για powerbank, τα mAh αποτελούν τον πιο βασικό δείκτη της χωρητικότητας που θα έχεις διαθέσιμη.'

    const result = composeMetaDescription([subtitle, body])!

    expect(subtitle.length).toBeLessThan(META_DESCRIPTION_MIN_LENGTH)
    expect(result.startsWith(subtitle)).toBe(true)
    expect(result.length).toBeGreaterThanOrEqual(META_DESCRIPTION_MIN_LENGTH)
    expect(result.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX_LENGTH)
  })

  it('honours an overridden band', () => {
    expect(composeMetaDescription(['Lead', 'Tail'], { min: 2 })).toBe('Lead')
    expect(composeMetaDescription(['Lead copy here', 'Tail'], { min: 99, max: 10 }))
      .toBe('Lead…')
  })
})

describe('isAddressTag', () => {
  it.each([
    ['the canonical link', { tag: 'link', props: { rel: 'canonical', href: 'https://shop.test/a' } }],
    ['an hreflang alternate', { tag: 'link', props: { rel: 'alternate', hreflang: 'en', href: 'https://shop.test/en/a' } }],
    ['og:url', { tag: 'meta', props: { property: 'og:url', content: 'https://shop.test/a' } }],
  ])('names the address in %s', (_name, tag) => {
    expect(isAddressTag(tag)).toBe(true)
  })

  it.each([
    ['an icon', { tag: 'link', props: { rel: 'icon', href: '/favicon.ico' } }],
    ['a preconnect', { tag: 'link', props: { rel: 'preconnect', href: 'https://assets.shop.test' } }],
    ['og:type', { tag: 'meta', props: { property: 'og:type', content: 'website' } }],
    ['a robots meta', { tag: 'meta', props: { name: 'robots', content: 'noindex' } }],
    ['a script', { tag: 'script', props: { property: 'og:url' } }],
  ])('does not in %s', (_name, tag) => {
    expect(isAddressTag(tag)).toBe(false)
  })
})

// The page itself is held by test/e2e/pageRenders.ts, where the schema.org
// module adds the date.
describe('withoutPriceValidUntil', () => {
  it('takes the end date out of every offer and keeps the rest', () => {
    const graph = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Product', 'name': 'a "priceValidUntil" b', 'offers': { '@type': 'Offer', 'price': '39.58', 'priceValidUntil': '2027-12-30T00:00:00.000Z' } },
        { '@type': 'Product', 'offers': [{ '@type': 'Offer', 'validFrom': '2026-09-21', 'priceValidUntil': '2027-12-30T00:00:00.000Z' }] },
      ],
    }

    expect(JSON.parse(withoutPriceValidUntil(JSON.stringify(graph)))).toEqual({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Product', 'name': 'a "priceValidUntil" b', 'offers': { '@type': 'Offer', 'price': '39.58' } },
        { '@type': 'Product', 'offers': [{ '@type': 'Offer', 'validFrom': '2026-09-21' }] },
      ],
    })
  })
})
