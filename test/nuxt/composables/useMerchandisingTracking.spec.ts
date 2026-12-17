import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { defineComponent, h, nextTick } from 'vue'
import WebsideSectionsShell from '~/components/variants/webside/Page/SectionsShell.vue'
import { createViewportMock } from '~~/test/helpers/intersection'
import { makeProductSearchHit } from '~~/test/fixtures/productFilters'
import Renderer from '~/components/PageSection/Renderer.vue'
import SectionsShell from '~/components/Page/SectionsShell.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makeProductCard } from '~~/test/fixtures/product'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

registerEndpoint('/api/texts/overrides', () => ({}))

const gtag = vi.hoisted(() => vi.fn())
mockNuxtImport('useGoogleTag', () => () => ({ gaId: 'G-TEST123456', gtag }))

const viewport = createViewportMock()

function consent(granted: boolean) {
  const { isConsentGiven, cookiesEnabledIds } = useCookieControl()
  isConsentGiven.value = true
  cookiesEnabledIds.value = granted ? ['analytics_storage'] : ['ad_storage']
}

beforeEach(() => {
  setTenant()
  setTenantFeatures({ catalogue: true })
  consent(true)
  vi.stubGlobal('IntersectionObserver', viewport.Observer)
})

afterEach(() => {
  viewport.reset()
  vi.unstubAllGlobals()
  consent(false)
})

const grid = () => mountSuspended(Renderer, {
  route: false,
  props: {
    section: makeBuilderSection({
      id: 'grid-42',
      componentType: 'products_grid',
      props: {
        heading: 'Προσφορές',
        products: {
          status: 'ok',
          items: [7, 8].map(id => makeProductCard({ id })),
          total: 2,
          descriptor: { mode: 'filter', ordering: 'newest', limit: 8 },
        },
      },
    }),
  },
})

const list = { item_list_id: 'grid-42', item_list_name: 'Προσφορές' }
const first = { item_id: '7', item_name: 'Προϊόν 7', price: 62, quantity: 1, index: 0 }
const second = { item_id: '8', item_name: 'Προϊόν 8', price: 62, quantity: 1, index: 1 }

it.each(['default', 'webside', 'ekfyseosfyteias'])('selects the second card in %s only with analytics consent', async (schemaName) => {
  setTenant({ schemaName })
  const wrapper = await grid()
  await vi.waitFor(() => expect(wrapper.findAll('li h3')).toHaveLength(2))
  const link = wrapper.findAll('li h3')[1]!
  consent(false)
  await link.trigger('click', { ctrlKey: true })
  expect(gtag.mock.calls).toEqual([])
  consent(true)
  await link.trigger('click', { ctrlKey: true })
  expect(gtag.mock.calls).toEqual([['event', 'select_item', { ...list, items: [second] }]])
  wrapper.unmount()
})

it('views the indexed list once at half visibility after consent', async () => {
  consent(false)
  const wrapper = await grid()
  await vi.waitFor(() => expect(wrapper.find('section').exists()).toBe(true))
  const section = wrapper.get('section').element
  viewport.enter(section)
  expect(gtag.mock.calls).toEqual([])
  viewport.leave(section)
  consent(true)
  await nextTick()
  expect(viewport.observedAt(0.5)).toContain(section)
  const show = (ratio: number) => viewport.move(section, ratio)
  show(0.49)
  expect(gtag.mock.calls).toEqual([])
  show(0.5)
  show(0)
  show(1)
  expect(gtag.mock.calls).toEqual([['event', 'view_item_list', { ...list, items: [first, second] }]])
  wrapper.unmount()
})

it.each([
  ['default', 'hero_banner', undefined],
  ['default', 'hero_showcase', undefined],
  ['default', 'hero_showcase', 'bold'],
  ['webside', 'hero_showcase', 'bold'],
  ['default', 'cta_banner', undefined],
  ['ekfyseosfyteias', 'hero_banner', undefined],
  ['ekfyseosfyteias', 'cta_banner', undefined],
])('tracks %s %s %s at its page position', async (schemaName, componentType, look) => {
  setTenant({ schemaName })
  const wrapper = await mountSuspended(schemaName === 'webside' ? WebsideSectionsShell : SectionsShell, {
    route: false,
    props: {
      sections: [
        makeBuilderSection(),
        makeBuilderSection({ id: 'hero', componentType, props: { heading: 'Χειμώνας', look } }),
      ],
    },
  })
  await vi.waitFor(() => expect(wrapper.find('h1, h2').exists()).toBe(true))
  const heading = wrapper.get('h1, h2')
  const section = heading.element.closest('section')!
  const payload = { promotion_id: 'hero', promotion_name: 'Χειμώνας', creative_name: 'Χειμώνας', creative_slot: '1' }
  consent(false)
  viewport.enter(section)
  await heading.trigger('click')
  expect(gtag.mock.calls).toEqual([])
  viewport.leave(section)
  consent(true)
  await nextTick()
  expect(viewport.observedAt(0.5)).toContain(section)
  const show = (ratio: number) => viewport.move(section, ratio)
  show(0.49)
  expect(gtag.mock.calls).toEqual([])
  show(0.5)
  show(0)
  show(1)
  await heading.trigger('click')
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_promotion', payload],
    ['event', 'select_promotion', payload],
  ])
  wrapper.unmount()
})

it.each(['default', 'webside'])('tracks each %s slide separately and selects the clicked creative', async (schemaName) => {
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
            ? { artworks: ['Α', 'Β'].map((alt, index) => makeResolvedImage(`media/demo/uploads/hero-${index}.jpg`, alt)) }
            : { slides: [{ heading: 'Α' }, { heading: 'Β' }] }),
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
  b!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  const promotion = { promotion_id: 'carousel', promotion_name: 'Νέα' }
  const slideB = { ...promotion, creative_name: 'Β', creative_slot: '1' }
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_promotion', { ...promotion, creative_name: 'Α', creative_slot: '0' }],
    ['event', 'view_promotion', slideB],
    ['event', 'select_promotion', slideB],
  ])
  wrapper.unmount()
})

it('refuses all four events at the GA4 boundary on ad consent alone and after withdrawal', () => {
  const ga4 = useGA4()
  const promotion = { promotion_id: 'hero', creative_slot: '0' }
  const selection = { ...list, items: [second] }
  function send() {
    ga4.trackViewItemList(selection)
    ga4.trackSelectItem(selection)
    ga4.trackViewPromotion(promotion)
    ga4.trackSelectPromotion(promotion)
  }
  consent(false)
  send()
  consent(true)
  send()
  consent(false)
  send()
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_item_list', selection],
    ['event', 'select_item', selection],
    ['event', 'view_promotion', promotion],
    ['event', 'select_promotion', promotion],
  ])
})

it('useItemListTracking reports the master ID and flat name of a search hit already visible on consent', async () => {
  const hit = makeProductSearchHit({ id: 33, master: 8, name: 'Προϊόν 8' })
  const results = defineComponent({
    setup() {
      const select = useItemListTracking(() => 'search_results', () => 'Search results', () => [hit])
      return () => h('ol', { ref: 'listElement', onClick: () => select(0) })
    },
  })
  consent(false)
  const wrapper = await mountSuspended(results, { route: false })
  viewport.enter(wrapper.get('ol').element)
  await wrapper.get('ol').trigger('click')
  expect(gtag.mock.calls).toEqual([])
  consent(true)
  await nextTick()
  await wrapper.get('ol').trigger('click')
  const payload = {
    item_list_id: 'search_results',
    item_list_name: 'Search results',
    items: [{ ...second, index: 0 }],
  }
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_item_list', payload],
    ['event', 'select_item', payload],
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
        props: { title: 'Εκπτώσεις', link: '/products', artworks: [makeResolvedImage('media/demo/uploads/sale.jpg')] },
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
