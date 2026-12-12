import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SearchBar from '~/components/PageSection/SearchBar.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The search band holds the store's own search field (`search_field`,
 * `resolvePart`): the one its header opens, in every design, so the page has
 * one search. Each design's field is a stand-in naming its design.
 */
const searchField = vi.hoisted(() => (design: string) => ({
  __esModule: true,
  default: { props: ['placeholder', 'size'], template: `<div data-test="search" data-design="${design}" :data-size="size" :data-placeholder="placeholder" />` },
}))
vi.mock('~/components/Search/Input.vue', () => searchField('default'))
vi.mock('~/components/variants/webside/Search/Input.vue', () => searchField('webside'))

describe('PageSection/SearchBar', () => {
  it.each([
    ['the platform’s', 'shop_a', 'default'],
    ['webside’s own', 'webside', 'webside'],
  ])('holds %s search field, in its section size', async (_case, schemaName, design) => {
    setTenant({ schemaName })

    const wrapper = await mountSuspended(SearchBar, { route: false, props: { title: 'Βρες κάτι', search: {} } })

    await vi.waitFor(() => expect(wrapper.get('[data-test="search"]').attributes('data-design')).toBe(design))
    expect(wrapper.get('[data-test="search"]').attributes('data-size')).toBeUndefined()
  })

  it('asks the field for the part\'s own placeholder, and the design\'s own without one', async () => {
    setTenant({ schemaName: 'shop_a' })

    const own = await mountSuspended(SearchBar, { route: false, props: { search: { placeholder: 'Τι ψάχνεις;' } } })
    const plain = await mountSuspended(SearchBar, { route: false, props: { search: {} } })

    await vi.waitFor(() => expect(own.get('[data-test="search"]').attributes('data-placeholder')).toBe('Τι ψάχνεις;'))
    await vi.waitFor(() => expect(plain.find('[data-test="search"]').exists()).toBe(true))
    expect(plain.get('[data-test="search"]').attributes('data-placeholder')).toBeUndefined()
  })

  it('keeps the title alone while its part is hidden, and draws nothing when it has neither', async () => {
    setTenant({ schemaName: 'shop_a' })

    const titled = await mountSuspended(SearchBar, { route: false, props: { title: 'Βρες κάτι' } })
    const empty = await mountSuspended(SearchBar, { route: false, props: {} })

    expect(titled.text()).toBe('Βρες κάτι')
    expect(titled.find('[data-test="search"]').exists()).toBe(false)
    expect(empty.find('section').exists()).toBe(false)
    expect(empty.find('[data-test="search"]').exists()).toBe(false)
  })

  it('marks the field as the section\'s part on the editor\'s preview only', async () => {
    setTenant({ schemaName: 'shop_a' })
    const props = { search: { nodeId: 'bar-search' } }
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderPartMark()
        return () => h(SearchBar, props)
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false })
    const offCanvas = await mountSuspended(SearchBar, { route: false, props })

    await vi.waitFor(() => expect(onCanvas.find('[data-test="search"]').exists()).toBe(true))
    await vi.waitFor(() => expect(offCanvas.find('[data-test="search"]').exists()).toBe(true))
    expect(onCanvas.get('[data-test="search"]').element.closest(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('bar-search')
    expect(offCanvas.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })
})
