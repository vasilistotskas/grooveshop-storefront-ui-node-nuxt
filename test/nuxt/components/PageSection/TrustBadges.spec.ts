import { describe, it, expect, beforeEach } from 'vitest'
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

  it('makes the scrolling list focusable with a name when no badge is a link', async () => {
    const items: Item[] = [{ kind: 'payment', label: 'Visa', icon: 'i-lucide-credit-card' }]
    const unnamed = await mountBadges(items)
    const named = await mountBadges(items, 'Ασφαλείς πληρωμές')

    expect(unnamed.get('ul').attributes('tabindex')).toBe('0')
    expect(unnamed.get('ul').attributes('aria-label')).toBe('Σήματα εμπιστοσύνης')
    expect(named.get('ul').attributes('tabindex')).toBe('0')
    expect(named.get('ul').attributes('aria-label')).toBe('Ασφαλείς πληρωμές')
  })

  it('leaves the list out of the tab order when a badge already takes focus', async () => {
    const items: Item[] = [{ kind: 'payment', label: 'Visa', icon: 'i-lucide-credit-card', href: '/payments' }]
    const wrapper = await mountBadges(items)

    expect(wrapper.get('ul').attributes('tabindex')).toBeUndefined()
    expect(wrapper.get('ul').attributes('aria-label')).toBeUndefined()
  })
})
