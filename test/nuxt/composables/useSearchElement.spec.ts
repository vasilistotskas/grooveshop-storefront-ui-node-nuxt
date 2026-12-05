import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

async function readSearch(part: SearchElementProps | undefined, sectionId?: string): Promise<SearchElement | undefined> {
  let result: SearchElement | undefined
  const Reader = defineComponent({
    setup() {
      const read = useSearchElement()
      result = read('search', part)
      return () => h('div')
    },
  })
  const Host = defineComponent({
    setup() {
      if (sectionId) provideCanvasSectionId(sectionId)
      return () => h(Reader)
    },
  })
  await mountSuspended(Host, { route: false })
  return result
}

describe('useSearchElement', () => {
  it('returns undefined for a hidden part', async () => {
    expect(await readSearch(undefined)).toBeUndefined()
  })

  it('returns the slot and empty mark for an empty part off the canvas', async () => {
    expect(await readSearch({})).toStrictEqual({
      slot: 'search',
      mark: {},
    })
  })

  it('passes through a custom placeholder and omits an empty one', async () => {
    expect(await readSearch({ placeholder: 'Τι ψάχνεις;' })).toStrictEqual({
      slot: 'search',
      placeholder: 'Τι ψάχνεις;',
      mark: {},
    })
    expect(await readSearch({ placeholder: '' })).toStrictEqual({
      slot: 'search',
      mark: {},
    })
  })

  it('attaches the canvas mark only inside a canvas section', async () => {
    const onCanvas = await readSearch({}, 'hero')
    const offCanvas = await readSearch({})

    expect(onCanvas?.mark).toStrictEqual({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: 'hero-search' })
    expect(offCanvas?.mark).toStrictEqual({})
  })
})
