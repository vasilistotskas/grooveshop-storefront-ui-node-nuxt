import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { nextTick } from 'vue'
import WebsideSectionsShell from '~/components/variants/webside/Page/SectionsShell.vue'
import Renderer from '~/components/PageSection/Renderer.vue'
import SectionsShell from '~/components/Page/SectionsShell.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { createViewportMock } from '~~/test/helpers/intersection'
import { setAnalyticsConsent } from '~~/test/helpers/consent'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

registerEndpoint('/api/texts/overrides', () => ({}))

const gtag = vi.hoisted(() => vi.fn())
mockNuxtImport('useGoogleTag', () => () => ({ gaId: 'G-TEST123456', gtag }))

const viewport = createViewportMock()

beforeEach(() => {
  setTenant()
  setTenantFeatures({ catalogue: true })
  setAnalyticsConsent(true)
  vi.stubGlobal('IntersectionObserver', viewport.Observer)
})

afterEach(() => {
  viewport.reset()
  vi.unstubAllGlobals()
  setAnalyticsConsent(false)
})

const button = (to: string) => ({ nodeId: `button-${to}`, label: 'Δείτε', to })

it.each([
  ['default', 'hero_banner', undefined],
  ['default', 'hero_showcase', undefined],
  ['default', 'hero_showcase', 'bold'],
  ['webside', 'hero_showcase', 'bold'],
  ['default', 'cta_banner', undefined],
  ['default', 'cta_banner', 'magazine'],
  ['webside', 'cta_banner', 'magazine'],
])('tracks %s %s %s at its page position and counts only its link', async (schemaName, componentType, look) => {
  setTenant({ schemaName })
  const wrapper = await mountSuspended(schemaName === 'webside' ? WebsideSectionsShell : SectionsShell, {
    route: false,
    props: {
      sections: [
        makeBuilderSection(),
        makeBuilderSection({ id: 'hero', componentType, props: { heading: 'Χειμώνας', look, primaryButton: button('/winter') } }),
      ],
    },
  })
  await vi.waitFor(() => expect(wrapper.find('a[href$="/winter"]').exists()).toBe(true))
  const heading = wrapper.get('h1, h2')
  const link = wrapper.get('a[href$="/winter"]')
  const section = heading.element.closest('section')!
  const payload = { promotion_id: 'hero', promotion_name: 'Χειμώνας', creative_name: 'Χειμώνας', creative_slot: '1' }
  setAnalyticsConsent(false)
  viewport.enter(section)
  await link.trigger('click', { ctrlKey: true })
  expect(gtag.mock.calls).toEqual([])
  viewport.leave(section)
  setAnalyticsConsent(true)
  await nextTick()
  expect(viewport.observed()).toContain(section)
  const show = (ratio: number) => viewport.move(section, ratio)
  show(0.49)
  expect(gtag.mock.calls).toEqual([])
  show(0.5)
  show(0)
  show(1)
  await heading.trigger('click')
  await link.trigger('click', { ctrlKey: true })
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_promotion', payload],
    ['event', 'select_promotion', payload],
  ])
  wrapper.unmount()
})

it.each(['default', 'webside'])('tracks each %s slide separately and selects the followed creative', async (schemaName) => {
  setTenant({ schemaName })
  const wrapper = await mountSuspended(Renderer, {
    route: false,
    props: {
      section: makeBuilderSection({
        id: 'carousel',
        componentType: 'hero_carousel',
        props: {
          title: 'Νέα',
          ...(schemaName === 'webside'
            ? { slides: ['Α', 'Β'].map((alt, index) => ({ image: { image: makeResolvedImage(`media/demo/uploads/hero-${index}.jpg`, alt) }, primaryButton: { to: '/news' } })) }
            : { slides: [{ heading: 'Α', primaryButton: button('/a') }, { heading: 'Β', primaryButton: button('/b') }] }),
        },
      }),
    },
  })
  await vi.waitFor(() => expect(wrapper.findAll(schemaName === 'webside' ? 'img' : 'h1, h2')).toHaveLength(2))
  const targets = viewport.observedAt(0.5).filter(element => wrapper.element.contains(element))
  expect(targets).toHaveLength(2)
  const [a, b] = targets
  viewport.enter(a!)
  viewport.move(b!, 0.5)
  viewport.leave(a!)
  viewport.enter(a!)
  const followed = b!.closest('a[href]') ?? b!.querySelector('a[href]')!
  followed.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }))
  const promotion = { promotion_id: 'carousel', promotion_name: 'Νέα' }
  const slideB = { ...promotion, creative_name: 'Β', creative_slot: '1' }
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_promotion', { ...promotion, creative_name: 'Α', creative_slot: '0' }],
    ['event', 'view_promotion', slideB],
    ['event', 'select_promotion', slideB],
  ])
  wrapper.unmount()
})

it('views a banner taller than the screen only once half of it is on screen', async () => {
  const wrapper = await mountSuspended(SectionsShell, {
    route: false,
    props: { sections: [makeBuilderSection({ id: 'hero', componentType: 'hero_banner', props: { heading: 'Χειμώνας' } })] },
  })
  await vi.waitFor(() => expect(wrapper.find('h1, h2').exists()).toBe(true))
  const section = wrapper.get('h1, h2').element.closest('section')!
  await nextTick()
  viewport.place(section, { element: 1600, visible: 799, screen: 800 })
  expect(gtag.mock.calls).toEqual([])
  viewport.place(section, { element: 1600, visible: 800, screen: 800 })
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_promotion', { promotion_id: 'hero', promotion_name: 'Χειμώνας', creative_name: 'Χειμώνας', creative_slot: '0' }],
  ])
  wrapper.unmount()
})

it('uses the block title for linked webside artwork without its own description', async () => {
  setTenant({ schemaName: 'webside', storeName: 'Store' })
  const wrapper = await mountSuspended(Renderer, {
    route: false,
    props: {
      section: makeBuilderSection({
        id: 'hero-sale',
        componentType: 'hero_carousel',
        props: { title: 'Εκπτώσεις', slides: [{ image: { image: makeResolvedImage('media/demo/uploads/sale.jpg') }, primaryButton: { to: '/products' } }] },
      }),
    },
  })
  await vi.waitFor(() => expect(wrapper.find('a').exists()).toBe(true))
  const link = wrapper.get('a')
  viewport.enter(link.element)
  await link.trigger('click', { ctrlKey: true })
  const payload = { promotion_id: 'hero-sale', promotion_name: 'Εκπτώσεις', creative_name: 'Εκπτώσεις', creative_slot: '0' }
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_promotion', payload],
    ['event', 'select_promotion', payload],
  ])
  wrapper.unmount()
})
