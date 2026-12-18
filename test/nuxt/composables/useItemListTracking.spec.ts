import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { defineComponent, h, nextTick, ref } from 'vue'
import { makeProductSearchHit } from '~~/test/fixtures/productFilters'
import Renderer from '~/components/PageSection/Renderer.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makeProductCard } from '~~/test/fixtures/product'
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

const grid = (heading = 'Προσφορές') => mountSuspended(Renderer, {
  route: false,
  props: {
    section: makeBuilderSection({
      id: 'grid-42',
      componentType: 'products_grid',
      props: {
        heading,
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
  setAnalyticsConsent(false)
  await link.trigger('click', { ctrlKey: true })
  expect(gtag.mock.calls).toEqual([])
  setAnalyticsConsent(true)
  await link.trigger('click', { ctrlKey: true })
  expect(gtag.mock.calls).toEqual([['event', 'select_item', { ...list, items: [second] }]])
  wrapper.unmount()
})

it('views the indexed list once at half visibility after consent', async () => {
  setAnalyticsConsent(false)
  const wrapper = await grid()
  await vi.waitFor(() => expect(wrapper.find('section').exists()).toBe(true))
  const section = wrapper.get('section').element
  viewport.enter(section)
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
  expect(gtag.mock.calls).toEqual([['event', 'view_item_list', { ...list, items: [first, second] }]])
  wrapper.unmount()
})

it('names a section without a heading by its kind, in every language', async () => {
  const wrapper = await grid('')
  await vi.waitFor(() => expect(wrapper.findAll('li h3')).toHaveLength(2))
  await wrapper.findAll('li h3')[1]!.trigger('click', { ctrlKey: true })
  expect(gtag.mock.calls).toEqual([['event', 'select_item', { item_list_id: 'grid-42', item_list_name: 'newest', items: [second] }]])
  wrapper.unmount()
})

it('views a list taller than two screens once it covers half the screen', async () => {
  const wrapper = await grid()
  await vi.waitFor(() => expect(wrapper.find('section').exists()).toBe(true))
  const section = wrapper.get('section').element
  await nextTick()
  viewport.place(section, { element: 2400, visible: 399, screen: 800 })
  // The first report teaches the list its share: half the screen of a list three screens tall.
  await vi.waitFor(() => expect(viewport.observedAt(1 / 6)).toContain(section))
  expect(gtag.mock.calls).toEqual([])
  viewport.place(section, { element: 2400, visible: 400, screen: 800 })
  expect(gtag.mock.calls).toEqual([['event', 'view_item_list', { ...list, items: [first, second] }]])
  wrapper.unmount()
})

it('views each page of a list that stays mounted, indexed from its place in the whole list', async () => {
  const products = ref([makeProductCard({ id: 7 }), makeProductCard({ id: 8 })])
  const offset = ref(0)
  const results = defineComponent({
    setup() {
      const select = useItemListTracking(() => 'products', () => 'Products', () => products.value, () => offset.value)
      return () => h('ol', { ref: 'listElement', onClick: () => select(1) })
    },
  })
  const wrapper = await mountSuspended(results, { route: false })
  const element = wrapper.get('ol').element
  viewport.enter(element)
  await vi.waitFor(() => expect(gtag.mock.calls).toHaveLength(1))
  products.value = [makeProductCard({ id: 9 }), makeProductCard({ id: 10 })]
  offset.value = 2
  await nextTick()
  await vi.waitFor(() => expect(gtag.mock.calls).toHaveLength(2))
  await wrapper.get('ol').trigger('click')
  const products2 = { item_list_id: 'products', item_list_name: 'Products' }
  const card = (id: number, index: number) => ({ item_id: String(id), item_name: `Προϊόν ${id}`, price: 62, quantity: 1, index })
  expect(gtag.mock.calls).toEqual([
    ['event', 'view_item_list', { ...products2, items: [card(7, 0), card(8, 1)] }],
    ['event', 'view_item_list', { ...products2, items: [card(9, 2), card(10, 3)] }],
    ['event', 'select_item', { ...products2, items: [card(10, 3)] }],
  ])
  wrapper.unmount()
})

it('measures a list again when it grows while partly seen', async () => {
  const wrapper = await grid()
  await vi.waitFor(() => expect(wrapper.find('section').exists()).toBe(true))
  const section = wrapper.get('section').element
  const screen = window.innerHeight
  await nextTick()
  viewport.place(section, { element: screen * 3, visible: screen * 3 / 8, screen })
  await vi.waitFor(() => expect(viewport.observedAt(1 / 6)).toContain(section))
  // More cards load below: the list doubles, the same part of it on screen.
  viewport.place(section, { element: screen * 6, visible: screen * 3 / 8, screen })
  vi.spyOn(section, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ width: 1, height: screen * 6 }))
  window.dispatchEvent(new Event('resize'))
  await vi.waitFor(() => expect(viewport.observedAt(1 / 12)).toContain(section))
  expect(gtag.mock.calls).toEqual([])
  viewport.place(section, { element: screen * 6, visible: screen / 2, screen })
  expect(gtag.mock.calls).toEqual([['event', 'view_item_list', { ...list, items: [first, second] }]])
  wrapper.unmount()
})

it('keeps the shown page\'s places while the next page loads', async () => {
  const products = ref([makeProductCard({ id: 7 })])
  const offset = ref(0)
  const results = defineComponent({
    setup() {
      const select = useItemListTracking(() => 'products', () => 'Products', () => products.value, () => offset.value)
      return () => h('ol', { ref: 'listElement', onClick: () => select(0) })
    },
  })
  const wrapper = await mountSuspended(results, { route: false })
  offset.value = 12
  await nextTick()
  await wrapper.get('ol').trigger('click')
  products.value = [makeProductCard({ id: 9 })]
  await nextTick()
  await wrapper.get('ol').trigger('click')
  const list = { item_list_id: 'products', item_list_name: 'Products' }
  const card = (id: number, index: number) => ({ item_id: String(id), item_name: `Προϊόν ${id}`, price: 62, quantity: 1, index })
  expect(gtag.mock.calls).toEqual([
    ['event', 'select_item', { ...list, items: [card(7, 0)] }],
    ['event', 'select_item', { ...list, items: [card(9, 12)] }],
  ])
  wrapper.unmount()
})

it('reports the master ID and flat name of a search hit already visible on consent', async () => {
  const hit = makeProductSearchHit({ id: 33, master: 8, name: 'Προϊόν 8' })
  const results = defineComponent({
    setup() {
      const select = useItemListTracking(() => 'search_results', () => 'Search results', () => [hit], () => 0)
      return () => h('ol', { ref: 'listElement', onClick: () => select(0) })
    },
  })
  setAnalyticsConsent(false)
  const wrapper = await mountSuspended(results, { route: false })
  viewport.enter(wrapper.get('ol').element)
  await wrapper.get('ol').trigger('click')
  expect(gtag.mock.calls).toEqual([])
  setAnalyticsConsent(true)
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
