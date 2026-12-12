import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import ElementGroup from '~/components/PageSection/ElementGroup.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * An open slot draws the elements a merchant gave it, in their order and each
 * as its own type, in every design; and nothing while it holds none.
 */
const group: ElementGroupProps = {
  nodeId: 'hero-extras',
  elements: [
    { type: 'badge', part: { nodeId: 'e1', label: 'Νέο' } },
    { type: 'button', part: { nodeId: 'e2', label: 'Δες τα όλα', to: '/products' } },
    { type: 'alert', part: { nodeId: 'e3', title: 'Καθυστέρηση', description: 'Αποστολή σε 5 ημέρες.' } },
    { type: 'avatar', part: { nodeId: 'e4', src: makeResolvedImage('media/shop_a/uploads/team/anna.jpg', 'Άννα') } },
    { type: 'separator', part: { nodeId: 'e5', label: 'Ή' } },
  ],
}

/** The slot as the editor's preview draws it. */
const onCanvas = (value: ElementGroupProps | undefined) => defineComponent({
  setup() {
    provideBuilderPartMark()
    return () => h(ElementGroup, { group: value })
  },
})

describe.each([
  ['the default design', 'test'],
  ['webside', 'webside'],
  ['ekfyseosfyteias', 'ekfyseosfyteias'],
])('PageSection/ElementGroup in %s', (_design, schemaName) => {
  beforeEach(() => {
    setTenant({ schemaName })
  })

  it('draws each element as its type, in the order it was given', async () => {
    const wrapper = await mountSuspended(ElementGroup, { route: false, props: { group } })

    await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true))
    await vi.waitFor(() => expect(wrapper.findAll('[data-slot="base"], a, [data-slot="root"]').length).toBeGreaterThanOrEqual(5))
    const order = wrapper.findAll('[data-slot="base"], a, [data-slot="root"]').map(element => element.text())
    expect(order[0]).toBe('Νέο')
    expect(order[1]).toBe('Δες τα όλα')
    expect(order[2]).toContain('Καθυστέρηση')
    expect(order.at(-1)).toBe('Ή')
    expect(wrapper.get('img').attributes('alt')).toBe('Άννα')
  })

  it('leaves out an element that draws nothing yet, and draws nothing when every one is such', async () => {
    const unfinished: ElementItem[] = [{ type: 'badge', part: { nodeId: 'e1' } }, { type: 'image', part: { nodeId: 'e2' } }]
    const mixed = await mountSuspended(ElementGroup, { route: false, props: { group: { nodeId: 'hero-extras', elements: [...unfinished, { type: 'badge', part: { nodeId: 'e3', label: 'Νέο' } }] } } })
    await vi.waitFor(() => expect(mixed.text()).toBe('Νέο'))

    const none = await mountSuspended(ElementGroup, { route: false, props: { group: { nodeId: 'hero-extras', elements: unfinished } } })
    expect(none.find('div').exists()).toBe(false)
  })

  it.each([[undefined], [{ nodeId: 'hero-extras' }], [{ nodeId: 'hero-extras', elements: [] }]])('draws nothing for %j', async (value) => {
    const wrapper = await mountSuspended(ElementGroup, { route: false, props: { group: value } })

    expect(wrapper.find('div').exists()).toBe(false)
  })

  it('marks the slot and each element on the editor\'s preview only', async () => {
    const canvas = await mountSuspended(onCanvas(group), { route: false })
    await vi.waitFor(() => expect(canvas.find('img').exists()).toBe(true))
    const marked = canvas.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(element => element.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))

    expect(marked).toEqual(['hero-extras', 'e1', 'e2', 'e3', 'e4', 'e5'])

    const live = await mountSuspended(ElementGroup, { route: false, props: { group } })
    await vi.waitFor(() => expect(live.find('img').exists()).toBe(true))
    expect(live.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })
})
