import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, effectScope, h } from 'vue'
import { injectHead } from '#imports'

const MARKER = 'declared-after-an-await'

/** The head entries that carry the `MARKER` meta. */
const declared = () => [...injectHead().entries.values()].filter(entry => JSON.stringify(entry.input).includes(MARKER))

/** A page composable that adds to the head after it has awaited. */
async function useLateHead() {
  const inPageScope = useSetupScope()
  await Promise.resolve()
  inPageScope(() => {
    useHead({ meta: [{ name: MARKER, content: 'yes' }] })
  })
}

describe('useSetupScope', () => {
  it('keeps what a composable adds after an await only as long as its component', async () => {
    const Page = defineComponent({
      async setup() {
        await useLateHead()
        return () => h('div')
      },
    })

    const wrapper = await mountSuspended(Page, { route: false })
    expect(declared()).toHaveLength(1)
    wrapper.unmount()

    expect(declared()).toEqual([])
  })

  it('registers nothing for a component left while it was loading', () => {
    const component = effectScope()
    const inPageScope = component.run(() => useSetupScope())!
    component.stop()
    const register = vi.fn()

    inPageScope(register)

    expect(register).not.toHaveBeenCalled()
  })
})
