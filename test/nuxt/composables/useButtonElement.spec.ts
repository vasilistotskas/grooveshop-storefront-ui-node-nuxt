import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { makeProductCard } from '~~/test/fixtures/product'

const LOOK: ButtonElementLook = { color: 'neutral', variant: 'solid', size: 'md' }

async function readButton(part: ButtonElementProps | undefined, onCanvas = false, given?: ButtonElementGiven): Promise<ButtonElement | undefined> {
  let result: ButtonElement | undefined
  const Reader = defineComponent({
    setup() {
      const read = useButtonElement()
      result = read(part, LOOK, given)
      return () => h('div')
    },
  })
  const Host = defineComponent({
    setup() {
      if (onCanvas) provideBuilderMark()
      return () => h(Reader)
    },
  })
  await mountSuspended(Host, { route: false })
  return result
}

describe('useButtonElement', () => {
  it('returns undefined when the part is hidden or lacks label or link', async () => {
    expect(await readButton(undefined)).toBeUndefined()
    expect(await readButton({ label: 'Shop' })).toBeUndefined()
    expect(await readButton({ to: '/products' })).toBeUndefined()
  })

  it('attaches the part nodeId mark on the canvas only', async () => {
    const part: ButtonElementProps = { nodeId: 'slide1-primaryButton', label: 'Shop', to: '/products' }
    const onCanvas = await readButton(part, true)
    const withoutId = await readButton({ label: 'Shop', to: '/products' }, true)
    const offCanvas = await readButton(part, false)

    expect(onCanvas?.mark).toStrictEqual({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: 'slide1-primaryButton' })
    expect(withoutId?.mark).toStrictEqual({})
    expect(offCanvas?.mark).toStrictEqual({})
  })

  it('lets a look end with its arrow only what leads somewhere, in the look\'s own dress', async () => {
    const action: ButtonElementAction = { kind: 'addToCart', product: { status: 'ok', value: makeProductCard({ stock: 4 }) } }
    const drawn = await Promise.all([
      { label: 'Shop', to: '/products' },
      { label: 'Shop', to: '/products', color: 'primary' as const },
      { label: 'Shop', action },
    ].map(part => readButton(part)))

    expect(drawn.map(button => [button?.ownLook, button?.arrow])).toEqual([[true, true], [false, false], [true, false]])
  })
})
