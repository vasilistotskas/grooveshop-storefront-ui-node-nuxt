import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

/** A section's static parts are marked on the editor's preview only, by their derived ids. */
const Part = defineComponent({
  setup() {
    const mark = useBuilderPartMark()
    return () => h('a', mark('primaryButton'))
  },
})
const Section = (id?: string) => defineComponent({
  setup() {
    if (id) provideCanvasSectionId(id)
    return () => h(Part)
  },
})

describe('useBuilderPartMark', () => {
  it('marks a part with its derived id inside a section on the canvas', async () => {
    const wrapper = await mountSuspended(Section('hero'))

    expect(wrapper.get('a').attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('hero-primaryButton')
  })

  it('marks nothing off the canvas', async () => {
    const wrapper = await mountSuspended(Section())

    expect(wrapper.get('a').attributes()).toEqual({})
  })
})
