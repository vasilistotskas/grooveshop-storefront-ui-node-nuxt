import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

/** A static part is marked on the editor's preview only, by the `nodeId` `sectionProps` gave it. */
const Part = (part?: { nodeId?: string }) => defineComponent({
  setup() {
    const mark = useBuilderMark()
    return () => h('a', mark(part))
  },
})
const Section = (onCanvas: boolean, part?: { nodeId?: string }) => defineComponent({
  setup() {
    if (onCanvas) provideBuilderMark()
    return () => h(Part(part))
  },
})

/** A Nuxt UI list that draws its own items is marked as a whole, by the nodes of its items. */
const List = (onCanvas: boolean, items: Array<{ nodeId?: string }>) => {
  const Inner = defineComponent({
    setup() {
      const mark = useBuilderMark()
      return () => h('div', mark.items(items))
    },
  })
  return defineComponent({
    setup() {
      if (onCanvas) provideBuilderMark()
      return () => h(Inner)
    },
  })
}

describe('useBuilderMark', () => {
  it('marks a part with its nodeId on the canvas, at section or child depth', async () => {
    const sectionPart = await mountSuspended(Section(true, { nodeId: 'hero-primaryButton' }), { route: false })
    const slidePart = await mountSuspended(Section(true, { nodeId: 'slide1-image' }), { route: false })

    expect(sectionPart.get('a').attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('hero-primaryButton')
    expect(slidePart.get('a').attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('slide1-image')
  })

  it('marks nothing on the canvas when the part has no nodeId', async () => {
    const wrapper = await mountSuspended(Section(true, {}), { route: false })

    expect(wrapper.get('a').attributes()).toEqual({})
  })

  it('marks nothing off the canvas', async () => {
    const wrapper = await mountSuspended(Section(false, { nodeId: 'slide1-primaryButton' }), { route: false })

    expect(wrapper.get('a').attributes()).toEqual({})
  })

  it('marks a list by the nodes of its items, in order', async () => {
    const wrapper = await mountSuspended(List(true, [{ nodeId: 'q1' }, { nodeId: 'q2' }]), { route: false })

    expect(wrapper.get('div').attributes(BUILDER_CANVAS_ITEMS_ATTRIBUTE)).toBe('q1 q2')
  })

  it('keeps the place of an item with no nodeId, which is not marked, so the items after it stay where they are', async () => {
    const wrapper = await mountSuspended(List(true, [{ nodeId: 'q1' }, {}, { nodeId: 'q3' }]), { route: false })

    expect(wrapper.get('div').attributes(BUILDER_CANVAS_ITEMS_ATTRIBUTE)).toBe('q1  q3')
  })

  it('marks no list that holds no node at all, nor off the canvas', async () => {
    const unmarked = await mountSuspended(List(true, [{}, {}]), { route: false })
    const empty = await mountSuspended(List(true, []), { route: false })
    const offCanvas = await mountSuspended(List(false, [{ nodeId: 'q1' }]), { route: false })

    expect([unmarked, empty, offCanvas].map(wrapper => wrapper.get('div').attributes())).toEqual([{}, {}, {}])
  })

  it.each([
    [true, '/heading', '/heading'],
    [true, undefined, undefined],
    [false, '/heading', undefined],
  ] as const)('marks a text by its setting on the canvas alone (on it: %s, %s)', async (onCanvas, pointer, marked) => {
    const Text = defineComponent({
      setup() {
        const mark = useBuilderMark()
        return () => h('p', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text(pointer) })
      },
    })
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        if (onCanvas) provideBuilderMark()
        return () => h(Text)
      },
    }), { route: false })

    expect(wrapper.get('p').attributes(BUILDER_CANVAS_TEXT_ATTRIBUTE)).toBe(marked)
  })
})
