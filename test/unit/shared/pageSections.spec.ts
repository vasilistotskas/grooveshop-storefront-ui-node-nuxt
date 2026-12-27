import { describe, it, expect } from 'vitest'
import { makeResolvedImage } from '~~/test/fixtures/media'
import {
  HEADING_SECTION_TYPES,
  anchorHeading,
  headingSection,
  isTrailAlone,
  sectionDrawsBand,
  sectionRuns,
  sectionsHeadingText,
  sectionsProvideHours,
  sectionsProvideHeading,
  sectionsText,
  sectionsTitle,
} from '~~/shared/pageSections'
import { htmlToPlainText } from '~~/shared/utils/html'

/**
 * Which section owns a page's h1, which carries the opening hours, and
 * what the page's `<title>` should say. All three are page-level questions
 * answered from the section list, and getting the first one wrong cost
 * the homepage its h1 and `/contact` a second one.
 */
describe('pageSections', () => {
  it('knows the section types that own a page heading', () => {
    expect([...HEADING_SECTION_TYPES].sort()).toEqual([
      'hero_banner',
      'hero_showcase',
    ])
  })

  it('takes a section that holds the page\'s trail alone for the trail in its place, and any other for a section', () => {
    const trail = [{ type: 'page_trail' }]
    const drawn = (props: object) => [isTrailAlone(props), sectionDrawsBand({ componentType: 'free_section', props })]

    expect(drawn({ elements: trail })).toEqual([true, true])
    for (const props of [{ elements: trail, heading: 'Πού είμαι' }, { elements: trail, surface: 'muted' }, { elements: [...trail, { type: 'text' }] }, { elements: [{ type: 'text' }] }, {}]) {
      expect(drawn(props)).toEqual([false, false])
    }
  })

  it('calls a page by the heading that is its h1, else by the first any section draws', () => {
    const band = { componentType: 'newsletter_signup', props: { heading: 'Μία φορά την εβδομάδα' } }
    const text = { componentType: 'rich_text', props: { title: 'Ποιοι είμαστε' } }
    const hero = { componentType: 'hero_showcase', props: { heading: 'Μπες στο side', headingAccent: 'της τεχνολογίας' } }

    expect(sectionsTitle([{ componentType: 'spacer', props: {} }, band, text])).toBe('Μία φορά την εβδομάδα')
    expect(sectionsTitle([text, band])).toBe('Ποιοι είμαστε')
    expect(sectionsTitle([band, hero])).toBe('Μπες στο side της τεχνολογίας')
    expect(sectionsTitle([{ componentType: 'spacer' }])).toBeUndefined()
    expect(sectionsTitle(undefined)).toBeUndefined()
  })

  it('reads the running text of the sections in their order, rich text as words, and no headings or labels', () => {
    expect(sectionsText([
      { componentType: 'hero_banner', props: { eyebrow: 'Νέα', heading: 'Τίτλος', subheading: 'Κάτω από τον τίτλο.' } },
      { componentType: 'spacer' },
      { componentType: 'rich_text', props: { title: 'Ποιοι', content: '<p>Ποιοι <b>είμαστε</b>.</p>' } },
      { componentType: 'newsletter_signup', props: { description: ' Κάθε Δευτέρα <3 ', buttonText: 'Γράψου' } },
      { componentType: 'media_text', props: { body: 'Το κατάστημα.', note: 5 } },
    ], htmlToPlainText)).toEqual(['Κάτω από τον τίτλο.', 'Ποιοι είμαστε.', 'Κάθε Δευτέρα <3', 'Το κατάστημα.'])
  })

  it('reports a heading only when one of those is present', () => {
    expect(sectionsProvideHeading([{ componentType: 'hero_banner', props: { heading: 'Charge fast' } }])).toBe(true)
    // The contact band draws an h2 under the page's own h1.
    expect(sectionsProvideHeading([{ componentType: 'contact_panel', props: { heading: 'Call us' } }])).toBe(false)
    expect(sectionsProvideHeading([{ componentType: 'rich_text', props: { heading: 'Not an h1' } }])).toBe(false)
    expect(sectionsProvideHeading(undefined)).toBe(false)
  })

  // The heroes draw their h1 only with a heading (`v-if` on it): a hero
  // the merchant just inserted (the showcase preset is a search and a
  // picture) or one of artwork only leaves the page its own h1.
  it.each(['hero_banner', 'hero_showcase'])('counts a %s only when it has a heading', (componentType) => {
    const hero = (props?: Record<string, string>) => [{ componentType, props }]

    expect(sectionsProvideHeading(hero({ heading: 'Step into' }))).toBe(true)
    expect(sectionsProvideHeading(hero())).toBe(false)
    expect(sectionsProvideHeading(hero({ heading: '  ', subheading: 'Not the h1' }))).toBe(false)
  })

  it('leaves the page its own h1 over a hero laid out as a card, unless that leads the page', () => {
    const hero = (layout?: string) => ({ componentType: 'hero_banner', props: { heading: 'Charge fast', layout } })
    const layouts = [undefined, 'ring', 'type', 'card']

    expect(layouts.map(layout => sectionsProvideHeading([hero(layout)]))).toEqual([true, true, true, true])
    expect(layouts.map(layout => sectionsProvideHeading([{ componentType: 'rich_text' }, hero(layout)]))).toEqual([true, true, true, false])
  })

  it('gives the h1 to the first section that draws one', () => {
    const artwork = { componentType: 'hero_banner', props: {} }
    const first = { componentType: 'hero_showcase', props: { heading: 'Charge fast' } }
    const second = { componentType: 'hero_banner', props: { heading: 'Charge faster' } }

    expect(headingSection([artwork, first, second])).toBe(first)
    expect(headingSection([artwork])).toBeUndefined()
  })

  it('counts a showcase whose heading is only its accent line', () => {
    expect(sectionsProvideHeading([{ componentType: 'hero_showcase', props: { headingAccent: 'technology' } }])).toBe(true)
  })

  it('gives a page\'s working part the h1, none under a hero, and an h2 above one', () => {
    const form = { componentType: 'contact_form' }
    const hero = { componentType: 'hero_banner', props: { heading: 'Charge fast' } }
    const artwork = { componentType: 'hero_banner', props: {} }

    expect(anchorHeading([form], 0)).toBe('h1')
    expect(anchorHeading([artwork, form], 1)).toBe('h1')
    expect(anchorHeading([hero, form], 1)).toBeUndefined()
    expect(anchorHeading([form, hero], 0)).toBe('h2')
    expect(anchorHeading([hero, form, hero], 1)).toBeUndefined()
  })

  it('takes the title from the first hero that draws a heading', () => {
    expect(sectionsHeadingText([
      { componentType: 'hero_showcase', props: { search: {} } },
      { componentType: 'hero_banner', props: { heading: 'Charge fast' } },
    ])).toBe('Charge fast')
  })

  it('counts a hero carousel only when its first slide has a heading', () => {
    const carousel = (props: unknown) => [{ componentType: 'hero_carousel', props }]
    const image = makeResolvedImage('media/demo/uploads/a.jpg')

    expect(sectionsProvideHeading(carousel({ slides: [{ image, heading: 'Charge fast' }] })))
      .toBe(true)
    // Artwork only: a slide without copy, a blank heading,
    // or a heading on a LATER slide (rendered as an h2) owns no h1.
    expect(sectionsProvideHeading(carousel({ slides: [{ image }] }))).toBe(false)
    expect(sectionsProvideHeading(carousel({ slides: [{ image, heading: '  ' }] }))).toBe(false)
    expect(sectionsProvideHeading(carousel({
      slides: [{ image }, { image: makeResolvedImage('media/demo/uploads/b.jpg'), heading: 'Second' }],
    }))).toBe(false)
  })

  it('takes the page title from a hero carousel\'s first slide', () => {
    expect(sectionsHeadingText([
      { componentType: 'trust_badges', props: { heading: 'Not this one' } },
      { componentType: 'hero_carousel', props: { slides: [{ image: makeResolvedImage('media/demo/uploads/a.jpg'), heading: ' Charge fast ' }] } },
    ])).toBe('Charge fast')
  })

  it('reports opening hours only for the business_hours band', () => {
    expect(sectionsProvideHours([{ componentType: 'business_hours' }])).toBe(true)
    expect(sectionsProvideHours([{ componentType: 'contact_panel' }])).toBe(false)
    expect(sectionsProvideHours(undefined)).toBe(false)
  })

  it('takes the page title from the section that owns the heading', () => {
    const sections = [
      { componentType: 'partner_strip', props: { heading: 'Not this one' } },
      { componentType: 'hero_banner', props: { heading: 'Project register' } },
      { componentType: 'cta_banner', props: { heading: 'Nor this' } },
    ]

    expect(sectionsHeadingText(sections)).toBe('Project register')
  })

  it('takes both lines of a two-line heading as one title', () => {
    expect(sectionsHeadingText([
      { componentType: 'hero_showcase', props: { heading: ' Step into ', headingAccent: ' technology ' } },
    ])).toBe('Step into technology')
    expect(sectionsHeadingText([{ componentType: 'hero_showcase', props: { headingAccent: 'technology' } }])).toBe('technology')
    expect(sectionsHeadingText([{ componentType: 'hero_showcase', props: { heading: 'Step in' } }])).toBe('Step in')
    expect(sectionsHeadingText([{ componentType: 'hero_showcase', props: { heading: ' ', headingAccent: '' } }])).toBeUndefined()
  })

  it('falls through when the heading section carries no heading', () => {
    // The caller's fallback is the page's own SEO title or the store's; an
    // empty string must not win over it.
    expect(sectionsHeadingText([{ componentType: 'hero_banner', props: {} }]))
      .toBeUndefined()
    expect(sectionsHeadingText([
      { componentType: 'hero_banner', props: { heading: '   ' } },
    ])).toBeUndefined()
    expect(sectionsHeadingText([
      { componentType: 'hero_banner', props: { heading: 42 } },
    ])).toBeUndefined()
    expect(sectionsHeadingText([{ componentType: 'rich_text', props: { heading: 'x' } }]))
      .toBeUndefined()
    expect(sectionsHeadingText(undefined)).toBeUndefined()
  })
})

describe('sectionRuns', () => {
  const at = (id: string, componentType: string, props: Record<string, unknown> = {}) => ({ id, componentType, props })

  it('cuts a list into runs of edge-to-edge bands and of framed sections, in order, keyed by their first section', () => {
    const runs = sectionRuns([
      at('a', 'hero_carousel'),
      at('b', 'hero_showcase', { look: 'bold' }),
      at('c', 'store_assurances', { layout: 'card' }),
      at('d', 'products_grid', { look: 'bold' }),
      at('e', 'recently_viewed'),
      at('f', 'newsletter_signup', { look: 'bold' }),
    ])

    expect(runs.map(run => [run.key, run.bands, run.sections.map(section => section.id)])).toEqual([
      ['a', false, ['a']],
      ['b', true, ['b', 'c', 'd']],
      ['e', false, ['e']],
      ['f', true, ['f']],
    ])
  })

  it('lays a section in the magazine look, and a hero in one of its layouts, edge to edge', () => {
    const runs = sectionRuns([
      at('a', 'media_text', { look: 'magazine' }),
      at('b', 'hero_banner', { layout: 'type' }),
      at('c', 'hero_banner'),
      at('d', 'media_text'),
    ])

    expect(runs.map(run => [run.key, run.bands, run.sections.map(section => section.id)])).toEqual([['a', true, ['a', 'b']], ['c', false, ['c', 'd']]])
  })

  it('keeps every section in the look it always had framed', () => {
    const runs = sectionRuns([
      at('a', 'hero_showcase'),
      at('b', 'store_assurances'),
      at('c', 'products_grid'),
      at('d', 'blog_posts_grid'),
      at('e', 'newsletter_signup'),
      at('f', 'blog_categories', { layout: 'tiles' }),
    ])

    expect(runs.map(run => run.bands)).toEqual([false])
  })

  it('lays the tiles out edge to edge in their bold look only, and the posts as a feature card', () => {
    expect(sectionRuns([at('a', 'blog_categories', { layout: 'tiles', look: 'bold' })])[0]?.bands).toBe(true)
    expect(sectionRuns([at('a', 'blog_categories', { layout: 'slider', look: 'bold' })])[0]?.bands).toBe(false)
    expect(sectionRuns([at('a', 'blog_posts_grid', { layout: 'feature' })])[0]?.bands).toBe(true)
  })

  it('has no run for no section', () => {
    expect(sectionRuns([])).toEqual([])
  })
})
