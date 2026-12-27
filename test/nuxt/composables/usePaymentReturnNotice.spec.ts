import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { setTenant } from '~~/test/helpers/tenant'

const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

const Page = defineComponent({
  setup() {
    usePaymentReturnNotice()
    return () => h('div')
  },
})

/** What a shopper the provider's page sent back is told, once. */
describe('usePaymentReturnNotice', () => {
  beforeEach(() => {
    setTenant()
    toastAdd.mockClear()
  })

  it.each([
    ['/cart?canceled=true&recovered=1', 'Η πληρωμή ακυρώθηκε', 'warning', '/cart?recovered=1'],
    ['/cart?error=declined', 'Σφάλμα πληρωμής', 'error', '/cart'],
  ])('says it at %s, and takes it off the address', async (route, title, color, left) => {
    await mountSuspended(Page, { route })

    expect(toastAdd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title, color }))
    await vi.waitFor(() => expect(useRouter().currentRoute.value.fullPath).toBe(left))
  })

  it('says nothing to anyone else', async () => {
    await mountSuspended(Page, { route: '/cart?recovered=1' })

    expect(toastAdd).not.toHaveBeenCalled()
    expect(useRouter().currentRoute.value.fullPath).toBe('/cart?recovered=1')
  })
})
