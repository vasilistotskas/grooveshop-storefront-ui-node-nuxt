import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { ResolvedImage } from '~~/shared/types/builderData'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'
import TrustBadges from '~/components/PageSection/TrustBadges.vue'

type Item = { kind: 'payment' | 'shipping' | 'ai' | 'custom', label: string, icon?: string, image?: ResolvedImage, href?: string }

const mountBadges = (items: Item[], heading?: string) => mountSuspended(TrustBadges, { route: false, props: { items, heading } })

describe('PageSection/TrustBadges image', () => {
  beforeEach(() => {
    setTenant()
  })

  it('draws the logo, named by the badge label when the image says nothing', async () => {
    const wrapper = await mountBadges([{ kind: 'payment', label: 'Visa', image: makeResolvedImage('media/demo/uploads/visa.svg') }])

    expect(wrapper.get('img').attributes('alt')).toBe('Visa')
  })

  it.each([[false], [true]])('falls back to the icon when the logo is gone (scrolling row: %s)', async (marquee) => {
    const items: Item[] = [{ kind: 'payment', label: 'Visa', icon: 'i-lucide-credit-card', image: { status: 'missing' } }]
    const wrapper = await mountSuspended(TrustBadges, { route: false, props: { marquee, items } })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'UIcon' }).props('name')).toBe('i-lucide-credit-card')
  })

  it.each([[false], [true]])('names a logo by what the image says, over the label (scrolling row: %s)', async (marquee) => {
    const image: ResolvedImage = makeResolvedImage('media/demo/uploads/visa.png', 'Λογότυπο Visa')
    const wrapper = await mountSuspended(TrustBadges, { route: false, props: { marquee, items: [{ kind: 'payment', label: 'Visa', image }] } })

    expect(wrapper.get('img').attributes('alt')).toBe('Λογότυπο Visa')
  })

  it('draws the logo on both paths', async () => {
    const items: Item[] = [{ kind: 'payment', label: 'Visa', image: makeResolvedImage('media/demo/uploads/visa.svg') }]
    const row = await mountSuspended(TrustBadges, { route: false, props: { items } })
    const marquee = await mountSuspended(TrustBadges, { route: false, props: { items, marquee: true } })

    expect(row.find('img').exists()).toBe(true)
    expect(marquee.find('img').exists()).toBe(true)
  })

  it.each([[false], [true]])('draws a badge with a link as a link, and one without as text (scrolling row: %s)', async (marquee) => {
    const items: Item[] = [{ kind: 'payment', label: 'Visa', href: '/payments' }, { kind: 'shipping', label: 'ACS' }]
    const wrapper = await mountSuspended(TrustBadges, { route: false, props: { marquee, items } })

    const links = wrapper.findAll('a')
    // A marquee repeats its content.
    expect([...new Set(links.map(link => `${link.text()} ${link.attributes('href')}`))]).toEqual(['Visa /payments'])
    expect(wrapper.find('ulink').exists()).toBe(false)
  })

  it('leaves only the first copy of the scrolling row to the keyboard and a screen reader', async () => {
    const items: Item[] = [{ kind: 'payment', label: 'Visa', href: '/payments' }, { kind: 'shipping', label: 'ACS' }]
    const wrapper = await mountSuspended(TrustBadges, { route: false, props: { marquee: true, items } })

    expect(wrapper.findAll('a').map(link => [link.element.closest('[aria-hidden=true]') !== null, link.attributes('tabindex')]))
      .toEqual([[false, undefined], [true, '-1'], [true, '-1'], [true, '-1']])
    // `inert` would stop a click too.
    expect(wrapper.find('[inert]').exists()).toBe(false)
  })

  describe('the row under the keyboard', () => {
    const { happyDOM } = window as unknown as { happyDOM: { setViewport: (size: { width: number, height: number }) => void } }
    const { innerWidth, innerHeight } = window
    const PHONE = 390
    const DESKTOP = 1280
    const TEXT: Item[] = [{ kind: 'payment', label: 'Visa', icon: 'i-lucide-credit-card' }]
    const LINKED: Item[] = [{ ...TEXT[0]!, href: '/payments' }]

    afterEach(() => {
      happyDOM.setViewport({ width: innerWidth, height: innerHeight })
    })

    it.each([
      ['a phone, where it scrolls', PHONE, TEXT, undefined, ['0', 'Σήματα εμπιστοσύνης']],
      ['a phone, named by its heading', PHONE, TEXT, 'Ασφαλείς πληρωμές', ['0', 'Ασφαλείς πληρωμές']],
      ['a phone, where a link in it takes the focus', PHONE, LINKED, undefined, [undefined, undefined]],
      ['a desktop, where nothing scrolls', DESKTOP, TEXT, undefined, [undefined, undefined]],
    ] as const)('on %s', async (_, width, items, heading, [tabindex, label]) => {
      happyDOM.setViewport({ width, height: innerHeight })
      const row = (await mountBadges([...items], heading)).get('ul')

      expect(row.attributes('tabindex')).toBe(tabindex)
      expect(row.attributes('aria-label')).toBe(label)
    })
  })
})
