import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { sectionProps } from '~~/shared/builder/props'
import { makeProduct, makeProductReview } from '~~/test/fixtures/product'
import { filledSections, nodeIds } from '~~/test/helpers/filledNode'
import { productPageIn } from '~~/test/helpers/productPage'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The canvas marks every node of the product page too (`canvasMarks.spec.ts`
 * holds the other sections): its sections need a product, so the whole page is
 * drawn, with an element of each type in its open slot.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)
mockNuxtImport('useBuilderSurface', () => () => 'canvas')
mockNuxtImport('useRoute', () => () => ({
  params: { id: '123', slug: 'product-123' }, query: {}, path: '/products/123/product-123', fullPath: '/products/123/product-123', name: 'products-id-slug___el', hash: '', matched: [], meta: {},
}))
// UTooltip needs UApp's TooltipProvider, which a bare mount does not have.
mockComponent('UTooltip', { template: '<div><slot /></div>' })

const TYPES = ['product_main', 'product_reviews', 'product_suggestions'] as const
const LABEL: Record<string, Record<string, unknown>> = {
  badge: { label: 'Νέο' },
  button: { label: 'Οδηγός', to: '/info' },
  alert: { title: 'Προσοχή' },
}

const sections = TYPES.map((type) => {
  const node = filledSections(builderEditorBlocks.get(type)!, type, { blocks: builderEditorBlocks, presetText: () => undefined, settings: definition => ({ ...LABEL[definition.type] }) })[type]!
  if (type === 'product_main') {
    const slot = node.blocks!['product_main-extras']!
    slot.blocks = Object.fromEntries(Object.entries(LABEL).map(([element, settings]) => [element, { type: `${element}@${builderEditorBlocks.get(element)!.version}`, settings }]))
    slot.blockOrder = Object.keys(LABEL)
  }
  return { id: type, componentType: type, props: sectionProps(node, type, builderEditorBlocks), embeddedVideos: [] }
})

const empty = { count: 0, next: null, previous: null, results: [] }
const routes = {
  '/api/builder/pages/product': { page: { sections } },
  '/api/products/123': { ...makeProduct({ id: 123, reviewAverage: 8, reviewCount: 1 }), ratingDistribution: [{ rate: 8, count: 1 }], productSafety: null },
  '/api/products/123/images': [],
  '/api/products/categories/all': [],
  '/api/products/123/reviews': { ...empty, count: 1, results: [makeProductReview()] },
  '/api/products/123/recommendations': { surface: 'pdp', items: [{ product: makeProduct({ id: 9 }), reason: { strategy: 'category', relationType: null, score: 1 } }] },
  '/api/shipping/policy': [],
  '/api/*': empty,
}

describe.each(['test', 'webside', 'ekfyseosfyteias'])('the canvas marks every node of the product page, in the design of %s', (schemaName) => {
  beforeEach(() => {
    clearNuxtData()
    setTenant()
    api.routes(routes)
  })

  it('its sections, its open slot and the elements in it', async () => {
    const wrapper = await mountSuspended(productPageIn(schemaName), { route: false })
    const marked = () => wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(mark => mark.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))
    const expected = [...TYPES, ...nodeIds(sections.map(({ props }) => props))]

    expect(expected.toSorted()).toEqual([...TYPES, 'product_main-extras', ...Object.keys(LABEL)].toSorted())
    await vi.waitFor(() => expect(expected.filter(id => !marked().includes(id))).toEqual([]), { timeout: 4000 })
  })

  it('says in its place that the open slot failed, where it can still be picked, and keeps the product', async () => {
    // No list at all, which reading the slot cannot survive.
    const [main, ...rest] = sections
    const failing = { ...main!, props: { extras: { nodeId: 'product_main-extras', elements: {} } } }
    api.routes({ ...routes, '/api/builder/pages/product': { page: { sections: [failing, ...rest] } } })
    const wrapper = await mountSuspended(productPageIn(schemaName), { route: false })

    const slot = `[${BUILDER_CANVAS_NODE_ATTRIBUTE}="product_main-extras"]`
    await vi.waitFor(() => expect(wrapper.find(slot).exists()).toBe(true), { timeout: 4000 })
    expect(wrapper.get(slot).text()).toContain(useNuxtApp().$i18n.t('builder_canvas.section_failed.title'))
    expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual(['Προϊόν 123'])
    expect(wrapper.find('#quantity').exists()).toBe(true)
  })
})
