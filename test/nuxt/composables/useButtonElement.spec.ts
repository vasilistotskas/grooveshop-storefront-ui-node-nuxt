import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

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
      if (onCanvas) provideBuilderPartMark()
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
})
