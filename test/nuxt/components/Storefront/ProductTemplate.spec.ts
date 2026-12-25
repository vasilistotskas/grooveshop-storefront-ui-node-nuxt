import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import ProductReviewsBand from '~/components/PageSection/ProductReviews.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makeProduct, makeProductReview, makeProductSafety } from '~~/test/fixtures/product'
import { productPageIn } from '~~/test/helpers/productPage'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The product page as a store saved it: whatever that is, the working part is
 * there once, the h1 is the product's name, and what the page says of its
 * reviews, to a shopper and to a search engine, is what it shows.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)
mockNuxtImport('useRoute', () => () => ({
  params: { id: '123', slug: 'product-123' },
  query: {},
  path: '/products/123/product-123',
  fullPath: '/products/123/product-123',
  name: 'products-id-slug___el',
  hash: '',
  matched: [],
  meta: {},
}))
// UTooltip needs UApp's TooltipProvider, which a bare mount does not have.
mockComponent('UTooltip', { template: '<div><slot /></div>' })

/** What the page tells the structured data of its product. */
const { schema } = vi.hoisted(() => ({ schema: { product: undefined as undefined | { value: Record<string, unknown> } } }))
mockNuxtImport('defineProduct', () => (input: { value: Record<string, unknown> }) => {
  schema.product = input
  return {}
})

const text = makeBuilderSection({ id: 'text', componentType: 'rich_text', props: { content: '<p>Ενότητα του καταστήματος</p>' } })
const main = (props: Record<string, unknown> = {}) => makeBuilderSection({ id: 'main', componentType: 'product_main', props })
const reviews = makeBuilderSection({ id: 'reviews', componentType: 'product_reviews' })
const suggestions = makeBuilderSection({ id: 'suggestions', componentType: 'product_suggestions' })
const hero = makeBuilderSection({ id: 'hero', componentType: 'hero_banner', props: { heading: 'Τίτλος του καταστήματος' } })

/** One that webside, too, lays edge to edge (`sectionDrawsBand`), beside the product. */
const band = makeBuilderSection({ id: 'band', componentType: 'hero_showcase', props: { heading: 'Ζώνη', look: 'bold' } })

const SUGGESTION = { product: makeProduct({ id: 9 }), reason: { strategy: 'category', relationType: null, score: 1 } }

/** Markup without Vue's own marks, the ids it generates and the wrappers that say nothing. */
function plainMarkup(html: string): string {
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  const comments = document.createTreeWalker(body, NodeFilter.SHOW_COMMENT)
  const marks: Node[] = []
  while (comments.nextNode()) marks.push(comments.currentNode)
  for (const mark of marks) mark.parentNode!.removeChild(mark)
  for (const element of body.querySelectorAll('*')) {
    for (const { name, value } of [...element.attributes]) if (/^(id|for|aria-[a-z]+)$/.test(name) && value.includes('v-')) element.setAttribute(name, '')
    const silent = element.tagName === 'DIV' && [...element.attributes].every(({ name, value }) => name === 'class' && value === 'grid grid-cols-1')
    if (silent) element.replaceWith(...element.childNodes)
  }
  return body.innerHTML.replace(/\s+/g, ' ')
}

function serve(sections: BuilderSection[] | null | 'failed') {
  const empty = { count: 0, next: null, previous: null, results: [] }
  api.routes({
    '/api/builder/pages/product': () => {
      if (sections === 'failed') throw Object.assign(new Error('unavailable'), { status: 503 })
      return { page: sections && { sections } }
    },
    '/api/products/123': {
      ...makeProduct({ id: 123, reviewAverage: 8.6, reviewCount: 1 }),
      ratingDistribution: [{ rate: 8, count: 1 }],
      productSafety: makeProductSafety(),
    },
    '/api/products/123/images': [],
    '/api/products/categories/all': [],
    '/api/products/123/reviews': { ...empty, count: 1, results: [makeProductReview()] },
    '/api/products/123/recommendations': { surface: 'pdp', items: [SUGGESTION] },
    '/api/products/123/*': empty,
    '/api/shipping/policy': [],
    '/api/*': empty,
  })
}

describe.each(['test', 'webside', 'ekfyseosfyteias'])('the product page in the design of %s', (schemaName) => {
  const Page = productPageIn(schemaName)
  beforeEach(() => {
    clearNuxtData()
    setTenant()
    schema.product = undefined
  })

  async function draw(sections: Parameters<typeof serve>[0]) {
    serve(sections)
    const wrapper = await mountSuspended(Page, { route: false })
    await flushPromises()
    /** The page's parts from top to bottom. */
    const parts = () => {
      const at = (selector: string) => wrapper.findAll(selector).map(node => node.element)
      const found = [
        ...at('#quantity').map(element => ['main', element] as const),
        ...at('#reviews').map(element => ['reviews', element] as const),
        ...at('a[href*="/products/9/"]').slice(0, 1).map(element => ['suggestions', element] as const),
        ...at('p').filter(({ textContent }) => textContent === 'Ενότητα του καταστήματος').map(element => ['text', element] as const),
      ]
      return found.toSorted(([, a], [, b]) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).map(([name]) => name)
    }
    return { wrapper, parts }
  }

  const STANDARD = schemaName === 'webside' ? ['main', 'suggestions', 'reviews'] : ['main', 'reviews', 'suggestions']

  it.each([
    ['never saved', null, STANDARD],
    ['that cannot be read', 'failed', STANDARD],
    ['saved with no section', [], ['main']],
    ['saved without its working part', [text], ['main', 'text']],
    ['with a section above its working part', [text, main()], ['text', 'main']],
    ['with its working part twice', [main(), text, main()], ['main', 'text']],
    ['with its reviews twice', [main(), reviews, text, { ...reviews, id: 'again' }], ['main', 'reviews', 'text']],
    ['with the suggestions first', [suggestions, main(), reviews], ['suggestions', 'main', 'reviews']],
  ] as const)('draws a page %s', async (_what, saved, expected) => {
    const { wrapper, parts } = await draw(saved as Parameters<typeof serve>[0])

    await vi.waitFor(() => expect(parts()).toEqual(expected))
    expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual(['Προϊόν 123'])
  })

  it('draws a page saved as it was the same as one never saved', async () => {
    const markup = async (sections: Parameters<typeof serve>[0]) => {
      const { wrapper, parts } = await draw(sections)
      await vi.waitFor(() => expect(parts()).toEqual(STANDARD))
      const html = plainMarkup(wrapper.html())
      wrapper.unmount()
      return html
    }
    const byType = { main: main(), reviews, suggestions }

    const saved = await markup(STANDARD.map(part => byType[part as keyof typeof byType]))
    clearNuxtData()
    expect(await markup(null)).toBe(saved)
  })

  it('keeps the product\'s name the h1, and the breadcrumb, under a hero', async () => {
    const { wrapper } = await draw([hero, main()])

    await vi.waitFor(() => expect(wrapper.findAll('h2').map(h2 => h2.text())).toContain('Τίτλος του καταστήματος'))
    expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual(['Προϊόν 123'])
    expect(wrapper.findAll('nav ol')).toHaveLength(1)
  })

  const origin = '[data-testid="review-origin"]'

  it('tells a search engine of the reviews it shows', async () => {
    const { wrapper } = await draw([main(), reviews])

    await vi.waitFor(() => expect(wrapper.find('#reviews').exists()).toBe(true))
    expect(schema.product!.value).toMatchObject({ aggregateRating: { reviewCount: 1 }, review: [{ '@type': 'Review' }] })
    expect(wrapper.findAll('a[href="#reviews"]')).toHaveLength(1)
    expect(wrapper.findAll(origin)).toHaveLength(1)
  })

  it('tells it of none on a page without them; the stars then link nowhere and say how reviews are checked', async () => {
    const { wrapper } = await draw([main()])

    expect(schema.product!.value.aggregateRating).toBeUndefined()
    expect(schema.product!.value.review).toBeUndefined()
    expect(wrapper.find('a[href="#reviews"]').exists()).toBe(false)
    expect(wrapper.find('[role="img"][aria-label^="Βαθμολογία"]').exists()).toBe(true)
    expect(wrapper.get('h1').element.parentElement!.querySelectorAll(origin)).toHaveLength(1)
  })

  it('draws no reviews, no stars and no word on them for a store with reviews off', async () => {
    setTenantFeatures({ productReviews: false })
    const { wrapper } = await draw([main(), reviews])

    expect(wrapper.find('#reviews').exists()).toBe(false)
    expect(wrapper.find('[role="img"][aria-label^="Βαθμολογία"]').exists()).toBe(false)
    expect(wrapper.find(origin).exists()).toBe(false)
    expect(schema.product!.value.aggregateRating).toBeUndefined()
  })

  it('keeps the product when its open slot fails', async () => {
    // No list at all, which reading the slot cannot survive.
    const { wrapper, parts } = await draw([main({ extras: { nodeId: 'main-extras', elements: {} } }), text])

    await vi.waitFor(() => expect(parts()).toEqual(['main', 'text']))
    expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual(['Προϊόν 123'])
  })

  it('lets a section above the product lead the page, and none under it', async () => {
    const { wrapper } = await draw([hero, main(), band, text, { ...hero, id: 'under' }])

    const placed = () => wrapper.findAllComponents({ name: 'PageSectionRenderer' }).map(section => [section.props('section').id, section.props('placement')])
    await vi.waitFor(() => expect(placed()).toEqual([['hero', 'top'], ['main', 'top'], ['band', 'below-content'], ['text', 'below-content'], ['under', 'below-content']]))
  })

  it('draws what the merchant put in the open slot under the buy button, and before the description', async () => {
    const { wrapper } = await draw([main({ extras: { nodeId: 'main-extras', elements: [{ type: 'badge', part: { nodeId: 'b', label: 'Δωρεάν χάραξη' } }] } })])

    await vi.waitFor(() => expect(wrapper.text()).toContain('Δωρεάν χάραξη'))
    const html = wrapper.html()
    expect(html.indexOf('id="quantity"')).toBeLessThan(html.indexOf('Δωρεάν χάραξη'))
    expect(html.indexOf('Δωρεάν χάραξη')).toBeLessThan(html.indexOf('Προδιαγραφές'))
  })
})

describe('a section of the product page', () => {
  it('fails on a page without a product, instead of drawing one it does not have', async () => {
    await expect(mountSuspended(ProductReviewsBand, { route: false })).rejects.toThrow('a page without a product')
  })
})
