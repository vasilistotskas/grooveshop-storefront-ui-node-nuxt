import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

async function readSearch(part: SearchElementProps | undefined, onCanvas = false): Promise<SearchElement | undefined> {
  let result: SearchElement | undefined
  const Reader = defineComponent({
    setup() {
      const read = useSearchElement()
      result = read(part)
      return () => h('div')
    },
  })
  const Host = defineComponent({
    setup() {
      if (onCanvas) provideBuilderPartMark()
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

  it('returns an empty mark for an empty part off the canvas', async () => {
    expect(await readSearch({})).toStrictEqual({
      mark: {},
    })
  })

  it('passes through a custom placeholder and omits an empty one', async () => {
    expect(await readSearch({ placeholder: 'Τι ψάχνεις;' })).toStrictEqual({
      placeholder: 'Τι ψάχνεις;',
      mark: {},
    })
    expect(await readSearch({ placeholder: '' })).toStrictEqual({
      mark: {},
    })
  })

  it('attaches the part nodeId mark on the canvas only', async () => {
    const onCanvas = await readSearch({ nodeId: 'hero-search' }, true)
    const offCanvas = await readSearch({ nodeId: 'hero-search' }, false)

    expect(onCanvas?.mark).toStrictEqual({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: 'hero-search' })
    expect(offCanvas?.mark).toStrictEqual({})
  })
})
