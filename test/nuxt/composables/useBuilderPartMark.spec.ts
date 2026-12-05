import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

/** A static part is marked on the editor's preview only, by the `nodeId` `sectionProps` gave it. */
const Part = (part?: { nodeId?: string }) => defineComponent({
  setup() {
    const mark = useBuilderPartMark()
    return () => h('a', mark(part))
  },
})
const Section = (onCanvas: boolean, part?: { nodeId?: string }) => defineComponent({
  setup() {
    if (onCanvas) provideBuilderPartMark()
    return () => h(Part(part))
  },
})

describe('useBuilderPartMark', () => {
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
})
