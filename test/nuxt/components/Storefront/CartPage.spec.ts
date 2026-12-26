import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { resolvePage } from '~/utils/variantRegistry'
import { useCartStore } from '~/stores/cart'
import '~/components/Storefront/Cart.vue'
import '~/components/variants/webside/Storefront/Cart.vue'
import '~/components/Storefront/SavedCart.vue'
import '~/components/Cart/SuggestionsBand.vue'
import '~/components/variants/webside/Cart/SuggestionsBand.vue'
import '~/components/PageSection/CtaBanner.vue'
import '~/components/PageSection/MediaText.vue'
import '~/components/PageSection/RichText.vue'
import '~/components/PageSection/ElementGroup.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makeCart } from '~~/test/fixtures/cart'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The cart as a page of the builder: without a document it is the design's own
 * cart, and with one the store's sections come below it, whatever they do.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

mockComponent('CartItemCard', { props: ['cartItem'], template: '<div data-stub="item" />' })
mockComponent('WebsideCartItemCard', { props: ['cartItem'], template: '<div data-stub="item" />' })
const strip = { props: ['surface', 'seedIds'], template: `<div data-stub="suggestions" :data-asked="[surface, seedIds?.join(',') ?? 'none'].join(':')" />` }
vi.mock('~/components/Product/Suggestions.vue', () => ({ default: strip }))
vi.mock('~/components/variants/webside/Product/Suggestions.vue', () => ({ default: strip }))
vi.mock('~/components/PageSection/MediaText.vue', async () => {
  const { defineComponent } = await import('vue')
  return { __esModule: true, default: defineComponent({ setup: () => new Promise<never>(() => {}) }) }
})
vi.mock('~/components/PageSection/CtaBanner.vue', async () => {
  const { defineComponent } = await import('vue')
  return { __esModule: true, default: defineComponent({ setup: async () => {
    await Promise.resolve()
    throw new Error('a fault in a section')
  } }) }
})

const text = (id: string) => makeBuilderSection({ id, componentType: 'rich_text', props: { content: `<p>${id}</p>` } })
const suggestions = makeBuilderSection({ id: 'more', componentType: 'product_suggestions' })
const badge = { nodeId: 'cart-extras', elements: [{ type: 'badge', part: { nodeId: 'badge', label: 'a badge of the store' } }] }
const cartMain = (props: Record<string, unknown> = {}) => makeBuilderSection({ id: 'cart', componentType: 'cart_main', props })

let page: unknown
let suggest: () => unknown
beforeEach(async () => {
  clearNuxtData()
  await useCartStore().cleanCartState()
  useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 1, product: { id: 7 } }, { id: 2, quantity: 1, product: { id: 5 } }] })
  page = { page: null }
  suggest = () => ({ surface: 'cart', items: [] })
  api.routes({
    '/api/builder/pages/cart': () => page,
    '/api/recommendations': () => suggest(),
    '/api/shipping/policy': () => [],
    '/api/shipping/free-shipping-info': () => ({ providers: [], minThreshold: 50, maxThreshold: 50, currency: 'EUR', countryCode: 'GR' }),
  })
})

async function mount(schemaName: string) {
  setTenant({ schemaName, recommendationsEnabled: true })
  setTenantFeatures({ productSuggestions: true })
  const wrapper = await mountSuspended(resolvePage('cart', schemaName), { route: '/cart' })
  await flushPromises()
  return wrapper
}
/** The lines, the store's words and the suggestions, in the order they are drawn. */
const drawn = (wrapper: Awaited<ReturnType<typeof mount>>) => wrapper.findAll('[data-stub], p')
  .map(node => node.attributes('data-asked') ?? node.attributes('data-stub') ?? node.text())
  .filter(entry => ['item', 'first', 'second', 'last'].includes(entry) || /^(?:cart|empty_cart):/.test(entry))

describe.each(['test', 'webside', 'ekfyseosfyteias'])('the cart in the design of %s', (schemaName) => {
  it('that no store saved is the design\'s own, its suggestions in it and no place kept below', async () => {
    const wrapper = await mount(schemaName)
    await vi.waitFor(() => expect(drawn(wrapper)).toEqual(['item', 'item', 'cart:7,5']))
    expect(wrapper.find('.h-lvh').exists()).toBe(false)
  })

  it('that cannot be read is the design\'s own', async () => {
    page = Promise.reject(new Error('no answer'))
    const wrapper = await mount(schemaName)
    await vi.waitFor(() => expect(drawn(wrapper)).toEqual(['item', 'item', 'cart:7,5']))
  })

  it('stands first, once, whatever the document says, and takes the sections of its short list alone', async () => {
    page = { page: { sections: [text('first'), makeBuilderSection({ id: 'hero', componentType: 'hero_banner', props: { heading: 'no hero here' } }), cartMain(), suggestions, cartMain(), text('last')] } }
    const wrapper = await mount(schemaName)
    await vi.waitFor(() => expect(drawn(wrapper)).toEqual(['item', 'item', 'first', 'cart:7,5', 'last']))
    expect(wrapper.text()).not.toContain('no hero here')
    expect(wrapper.findAll('h1')).toHaveLength(1)
  })

  it('without a section for them has no suggestions', async () => {
    page = { page: { sections: [cartMain(), text('first')] } }
    const wrapper = await mount(schemaName)
    await vi.waitFor(() => expect(drawn(wrapper)).toEqual(['item', 'item', 'first']))
  })

  it('suggests for an empty cart what the store has for one', async () => {
    useCartStore().cart = makeCart({ items: [] })
    page = { page: { sections: [cartMain(), suggestions] } }
    const wrapper = await mount(schemaName)
    await vi.waitFor(() => expect(drawn(wrapper)).toEqual(['empty_cart:none']))
  })

  it('has what the store put under the lines, and not in an empty cart', async () => {
    page = { page: { sections: [cartMain({ extras: badge })] } }
    const wrapper = await mount(schemaName)
    await vi.waitFor(() => expect(wrapper.text()).toContain('a badge of the store'))
    useCartStore().cart = makeCart({ items: [] })
    await vi.waitFor(() => expect(wrapper.text()).not.toContain('a badge of the store'))
  })

  it('stays, with the sections around it, when one of them throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    page = { page: { sections: [cartMain(), text('first'), makeBuilderSection({ id: 'throws', componentType: 'cta_banner' }), text('last')] } }
    const wrapper = await mount(schemaName)
    await vi.waitFor(() => expect(drawn(wrapper)).toEqual(['item', 'item', 'first', 'last']))
  })
})

it('draws the sections together, and without the one that never finishes once they have waited for it', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  page = { page: { sections: [cartMain(), text('first'), makeBuilderSection({ id: 'waits', componentType: 'media_text' }), text('last')] } }
  const wrapper = await mount('test')
  await vi.advanceTimersByTimeAsync(PRIVATE_SECTIONS_TOGETHER_MS - 100)
  expect(drawn(wrapper)).toEqual(['item', 'item'])
  await vi.advanceTimersByTimeAsync(200)
  expect(drawn(wrapper)).toEqual(['item', 'item', 'first', 'last'])
  vi.useRealTimers()
})

it('goes on without suggestions that take longer than a second, for good', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  let answer = (_: unknown) => {}
  suggest = () => new Promise((resolve) => {
    answer = resolve
  })
  page = { page: { sections: [cartMain(), suggestions, text('last')] } }
  const wrapper = await mount('test')
  await vi.advanceTimersByTimeAsync(PRIVATE_SECTIONS_WITHIN_MS - 100)
  expect(drawn(wrapper)).toEqual(['item', 'item'])
  await vi.advanceTimersByTimeAsync(200)
  expect(drawn(wrapper)).toEqual(['item', 'item', 'last'])
  answer({ surface: 'cart', items: [] })
  await vi.advanceTimersByTimeAsync(100)
  expect(drawn(wrapper)).toEqual(['item', 'item', 'last'])
  vi.useRealTimers()
})
