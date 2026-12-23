import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, effectScope, h, ref, watch } from 'vue'
import { injectHead } from '#imports'

const MARKER = 'declared-after-an-await'

/** The head entries that carry the `MARKER` meta. */
const declared = () => [...injectHead().entries.values()].filter(entry => JSON.stringify(entry.input).includes(MARKER))

const declare = () => useHead({ meta: [{ name: MARKER, content: 'yes' }] })

/** A page composable that registers after it has awaited. */
async function useLatePage(source: Ref<number>, seen: number[]) {
  const inPageScope = useSetupScope()
  await Promise.resolve()
  inPageScope(() => {
    declare()
    watch(source, value => seen.push(value))
  })
  return inPageScope(() => 'returned')
}

describe('useSetupScope', () => {
  it('keeps what a composable registers after an await only as long as its component', async () => {
    const source = ref(0)
    const seen: number[] = []
    let returned: string | undefined
    const Page = defineComponent({
      async setup() {
        returned = await useLatePage(source, seen)
        return () => h('div')
      },
    })

    const wrapper = await mountSuspended(Page, { route: false })
    source.value = 1
    await flushPromises()
    expect(returned).toBe('returned')
    expect(declared()).toHaveLength(1)
    wrapper.unmount()
    source.value = 2
    await flushPromises()

    expect(declared()).toEqual([])
    expect(seen).toEqual([1])
  })

  it('ends at once what is registered for a component left while it was loading', async () => {
    const source = ref(0)
    const seen: number[] = []
    const component = effectScope()
    const inPageScope = component.run(() => useSetupScope())!
    component.stop()

    const returned = inPageScope(() => {
      declare()
      watch(source, value => seen.push(value))
      return 'returned'
    })
    source.value = 1
    await flushPromises()

    expect(returned).toBe('returned')
    expect(declared()).toEqual([])
    expect(seen).toEqual([])
  })
})
