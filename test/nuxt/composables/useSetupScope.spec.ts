import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, effectScope, h } from 'vue'
import { injectHead } from '#imports'

const URL = 'https://shop.test/late'

/** The head entries that declare `URL`. */
const declared = () => [...injectHead().entries.values()].filter(entry => JSON.stringify(entry.input).includes(URL))

/** A page composable that declares its address after it has awaited. */
async function useLateHead() {
  const inPageScope = useSetupScope()
  await Promise.resolve()
  inPageScope(() => {
    useHead({ meta: [{ property: 'og:url', content: URL }] })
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
