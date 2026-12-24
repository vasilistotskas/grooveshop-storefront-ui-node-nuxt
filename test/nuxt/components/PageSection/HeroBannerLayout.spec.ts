import { describe, it, expect, beforeEach } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import HeroBanner from '~/components/PageSection/HeroBanner.vue'
import { sectionsProvideHeading } from '~~/shared/pageSections'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

const PROPS = {
  eyebrow: 'Συνεταιρισμός',
  heading: 'Ό,τι μας χαρίζει η φύση.',
  subheading: 'Έντεκα γυναίκες.',
  image: { image: makeResolvedImage('media/demo/uploads/jars.jpg', 'Βάζα') },
  primaryButton: { label: 'Το κελάρι', to: '/products' },
  secondaryButton: { label: 'Ποιες είμαστε', to: '/about' },
  stats: [{ value: '2024', label: 'Ίδρυση' }, { value: '11', label: 'Μέλη' }],
}
const LAYOUTS = ['ring', 'card', 'type'] as const

const mountHero = (props: Record<string, unknown>) => mountSuspended(HeroBanner, { route: false, props: { ...PROPS, ...props } })

describe('hero_banner in its layouts', () => {
  beforeEach(() => {
    setTenant()
  })

  it.each(LAYOUTS)('%s draws the copy, the figures and both buttons', async (layout) => {
    const wrapper = await mountHero({ layout })

    expect(wrapper.get('h1, h2').text()).toBe(PROPS.heading)
    expect(wrapper.text()).toContain(PROPS.eyebrow)
    expect(wrapper.text()).toContain(PROPS.subheading)
    expect(wrapper.findAll('dl > div').map(row => [row.get('dt').text(), row.get('dd').text()])).toEqual([['Ίδρυση', '2024'], ['Μέλη', '11']])
    expect(wrapper.findAll('a').map(a => [a.text(), a.attributes('href')])).toEqual([['Το κελάρι', '/products'], ['Ποιες είμαστε', '/about']])
  })

  // The page draws its own h1 when no section owns one, so the two must say the same.
  it.each(LAYOUTS)('%s is the page\'s h1 exactly where the page counts on it', async (layout) => {
    const wrapper = await mountHero({ layout })

    expect(wrapper.find('h1').exists()).toBe(sectionsProvideHeading([{ componentType: 'hero_banner', props: { ...PROPS, layout } }]))
    expect(wrapper.find('h1').exists()).toBe(layout !== 'card')
  })

  it('keeps the card\'s heading an h2 without a photograph too', async () => {
    const wrapper = await mountHero({ layout: 'card', image: undefined })

    expect([wrapper.find('h1').exists(), wrapper.get('h2').text(), wrapper.find('img').exists()]).toEqual([false, PROPS.heading, false])
  })

  it('loads the ring\'s photograph first, as the largest thing on the page, and the card\'s when it is near', async () => {
    const ring = (await mountHero({ layout: 'ring' })).get('img')
    const card = (await mountHero({ layout: 'card' })).get('img')

    expect([ring.attributes('loading'), ring.attributes('fetchpriority'), ring.attributes('alt')]).toEqual(['eager', 'high', 'Βάζα'])
    expect(card.attributes('loading')).toBe('lazy')
    // As wide as the desk it covers, and as the ~800px a phone's band shows.
    const widths = card.attributes('srcset')!.split(',').map(candidate => Number.parseInt(candidate.trim().split(' ')[1]!))
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(1536)
    expect(card.attributes('sizes')).toMatch(/^\(max-width: 767px\) 800px, /)
  })

  it('shows no photograph in large type alone', async () => {
    expect((await mountHero({ layout: 'type' })).find('img').exists()).toBe(false)
  })

  it('pulls the card up by its own padding, so no line of its text crosses the photograph\'s edge', async () => {
    const card = (await mountHero({ layout: 'card' })).get('h2').element.parentElement!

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
