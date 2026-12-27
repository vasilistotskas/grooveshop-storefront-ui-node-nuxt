import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import HeroBanner from '~/components/PageSection/HeroBanner.vue'
import Renderer from '~/components/PageSection/Renderer.vue'
import { sectionsHeadingText, sectionsProvideHeading } from '~~/shared/pageSections'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

const device = vi.hoisted(() => ({ mobile: false }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: ref(device.mobile) }))

const PROPS = {
  eyebrow: 'Συνεταιρισμός',
  heading: 'Ό,τι μας χαρίζει η φύση.',
  subheading: 'Έντεκα γυναίκες.',
  image: { image: makeResolvedImage('media/demo/uploads/jars.jpg', 'Βάζα') },
  primaryButton: { label: 'Το κελάρι', to: '/products' },
  secondaryButton: { label: 'Ποιες είμαστε', to: '/about' },
  stats: [{ value: '2024', label: 'Ίδρυση' }, { value: '11', label: 'Μέλη' }],
}
const LAYOUTS = ['split', 'ring', 'card', 'type'] as const

const mountHero = (props: Record<string, unknown>) => mountSuspended(HeroBanner, { route: false, props: { ...PROPS, ...props } })

/** The hero as the page draws it, `position` sections down. */
const mountAt = async (position: number, props: Record<string, unknown>) => {
  const wrapper = await mountSuspended(Renderer, { route: false, props: { position, section: makeBuilderSection({ componentType: 'hero_banner', props: { ...PROPS, ...props } }) } })
  await vi.waitFor(() => expect(wrapper.find('h1, h2').exists()).toBe(true))
  return wrapper
}

describe('hero_banner in its layouts', () => {
  beforeEach(() => {
    setTenant()
    device.mobile = false
  })

  it.each(LAYOUTS)('%s draws the copy, the figures and both buttons', async (layout) => {
    const wrapper = await mountHero({ layout })

    expect(wrapper.get('h1, h2').text()).toBe(PROPS.heading)
    expect(wrapper.text()).toContain(PROPS.eyebrow)
    expect(wrapper.text()).toContain(PROPS.subheading)
    expect(wrapper.findAll('dl > div').map(row => [row.get('dt').text(), row.get('dd').text()])).toEqual([['Ίδρυση', '2024'], ['Μέλη', '11']])
    expect(wrapper.findAll('a').map(a => [a.text(), a.attributes('href')])).toEqual([['Το κελάρι', '/products'], ['Ποιες είμαστε', '/about']])
  })

  // The page draws its own h1 and takes its title when no section owns one, so the two must say the same.
  it.each(LAYOUTS.flatMap(layout => [[layout, 0], [layout, 1]] as const))('%s, %i sections down, is the page\'s h1 exactly where the page counts on it', async (layout, position) => {
    const wrapper = await mountAt(position, { layout })
    const page = [...Array.from({ length: position }, () => ({ componentType: 'rich_text' })), { componentType: 'hero_banner', props: { ...PROPS, layout } }]

    expect(wrapper.find('h1').exists()).toBe(layout !== 'card' || position === 0)
    expect(sectionsProvideHeading(page)).toBe(wrapper.find('h1').exists())
    expect(sectionsHeadingText(page)).toBe(wrapper.find('h1').exists() ? PROPS.heading : undefined)
  })

  it('keeps the heading level of a card without a photograph', async () => {
    const wrapper = await mountAt(1, { layout: 'card', image: undefined })

    expect([wrapper.find('h1').exists(), wrapper.get('h2').text(), wrapper.find('img').exists()]).toEqual([false, PROPS.heading, false])
  })

  it.each([
    ['split', 0, 'eager', 'high'],
    ['ring', 0, 'eager', 'high'],
    ['card', 0, 'eager', 'high'],
    ['card', 1, 'lazy', undefined],
  ] as const)('loads the photograph of a %s, %i sections down, %s', async (layout, position, loading, priority) => {
    const img = (await mountAt(position, { layout })).get('img')

    expect([img.attributes('loading'), img.attributes('fetchpriority')]).toEqual([loading, priority])
  })

  // Under the copy there, it may be far down the page or on screen: the browser knows which.
  it('leaves the priority of a split hero\'s photograph on a phone to the browser, and asks for no preload', async () => {
    device.mobile = true
    const split = await mountAt(0, { layout: 'split' })
    const ring = await mountAt(0, { layout: 'ring' })

    expect(['loading', 'fetchpriority'].map(name => split.get('img').attributes(name))).toEqual(['eager', undefined])
    expect([split, ring].map(wrapper => wrapper.getComponent({ name: 'ImgWithFallback' }).props('preload'))).toEqual([false, true])
  })

  it('offers the card\'s photograph as wide as the desk it covers, and as the ~800px a phone\'s band shows', async () => {
    const img = (await mountHero({ layout: 'card' })).get('img')

    const widths = img.attributes('srcset')!.split(',').map(candidate => Number.parseInt(candidate.trim().split(' ')[1]!))
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(1536)
    expect(img.attributes('sizes')).toMatch(/^\(max-width: 767px\) 800px, /)
  })

  it('shows the whole photograph of a split hero in its own proportions, on the side the merchant chose', async () => {
    const image = { image: makeResolvedImage('media/demo/uploads/drawing.png', 'Σχέδιο') }
    const right = (await mountHero({ layout: 'split', image })).get('img')
    const left = (await mountHero({ layout: 'split', image, imagePosition: 'left' })).get('img')

    // The classes are the contract: `object-cover` is what would crop the photograph, and `lg:order-first` alone
    // moves it before the copy on a desk. Nothing is laid out here to look at instead.
    expect([right.attributes('width'), right.attributes('height'), right.classes().includes('object-cover')]).toEqual(['1600', '900', false])
    expect([right.classes().includes('lg:order-first'), left.classes().includes('lg:order-first')]).toEqual([false, true])
    // On a phone the copy comes first, whichever side the photograph has on a desk.
    expect(left.element.previousElementSibling!.querySelector('h1')).not.toBeNull()
  })

  it.each([['with', PROPS.image], ['without', undefined]])('keeps the paragraphs of a split hero\'s copy, %s a photograph', async (_name, image) => {
    const copy = (await mountHero({ layout: 'split', image, subheading: 'Πρώτη.\n\nΔεύτερη.' })).findAll('p').find(line => line.text().includes('Πρώτη'))!

    // The class is the contract: the paragraphs are line breaks in one text, which only this class makes visible.
    expect([copy.element.textContent!.trim(), copy.classes().includes('whitespace-pre-line')]).toEqual(['Πρώτη.\n\nΔεύτερη.', true])
  })

  it('is large type alone without the photograph of a split hero', async () => {
    const wrapper = await mountHero({ layout: 'split', image: undefined })

    expect([wrapper.find('img').exists(), wrapper.get('section').attributes('data-band-ground')]).toEqual([false, 'muted'])
  })

  it('shows no photograph in large type alone', async () => {
    expect((await mountHero({ layout: 'type' })).find('img').exists()).toBe(false)
  })

  it('pulls the card up by its own padding, so no line of its text crosses the photograph\'s edge', async () => {
    const card = (await mountHero({ layout: 'card' })).get('h1').element.parentElement!

    expect([...card.classList]).toEqual(expect.arrayContaining(['-mt-(--card-pad)', 'p-(--card-pad)']))
  })

  it('draws the letter behind the copy only in the ring, and never as text', async () => {
    const ring = await mountHero({ layout: 'ring', backdropLetter: 'φ' })
    const type = await mountHero({ layout: 'type', backdropLetter: 'φ' })

    expect([ring.get('section').attributes('data-letter'), ring.get('section').classes().includes('backdrop-letter')]).toEqual(['φ', true])
    expect(ring.findAll('span').filter(span => span.text().trim() === 'φ')).toEqual([])
    expect([type.get('section').attributes('data-letter'), type.get('section').classes().includes('backdrop-letter')]).toEqual([undefined, false])
  })

  it.each(LAYOUTS)('%s holds itself in the dark scheme when the section asks for it', async (layout) => {
    expect((await mountHero({ layout, theme: 'dark' })).get('section').classes()).toContain('dark')
    expect((await mountHero({ layout, theme: 'light' })).get('section').classes()).not.toContain('dark')
  })

  it('draws nothing without copy or a photograph', async () => {
    const wrapper = await mountSuspended(HeroBanner, { route: false, props: { layout: 'ring' } })

    expect(wrapper.find('section').exists()).toBe(false)
  })
})
