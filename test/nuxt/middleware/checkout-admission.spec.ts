import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteLocationNormalized } from 'vue-router'
import checkoutAdmission from '~/middleware/checkout-admission'
import { useCartStore } from '~/stores/cart'
import { makeCart } from '~~/test/fixtures/cart'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'

/** The one way into the checkout: which cart it opens for, judged as it is now. */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const { navigateToMock, toastAdd } = vi.hoisted(() => ({ navigateToMock: vi.fn((target: unknown) => target), toastAdd: vi.fn() }))
mockNuxtImport('$api', () => api)
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

const cartOf = (availableQuantity: number) => makeCart({ items: [{ id: 1, quantity: 2, availableQuantity, product: { id: 1, stock: 9 } }] })
const [HELD, FREE, EMPTY] = [cartOf(0), cartOf(9), makeCart({ items: [] })]
const EMPTY_SAID = [[{ title: 'Το καλάθι σου είναι άδειο', color: 'error' }]]

const at = (path: string) => useRouter().resolve(path) as unknown as RouteLocationNormalized
/** Heads for `path`, as the middleware before this one notes it, and asks to be let in. */
function enter(path = '/checkout', from = '/') {
  const to = at(path)
  navigationTargetOf(useNuxtApp()).start(to)
  return checkoutAdmission(to, at(from))
}
const toCart = (query: Record<string, string | undefined> = {}) => ({ path: '/cart', query: { canceled: undefined, error: undefined, ...query } })
const reads = () => api.callsTo('/api/cart').length

beforeEach(() => {
  setTenant()
  toastAdd.mockClear()
})

describe('checkout-admission middleware', () => {
  it.each([
    ['whose units came back', HELD, FREE],
    ['another tab filled', null, FREE],
    ['that was sound and is', FREE, FREE],
  ])('lets in a cart %s', async (_case, held, now) => {
    useCartStore().cart = held
    api.routes({ '/api/cart': now })

    expect(await enter()).toBeUndefined()
    expect([useCartStore().cart, reads(), toastAdd.mock.calls]).toEqual([FREE, 1, []])
  })

  it.each([
    ['is refused still', HELD, HELD, []],
    ['came to be refused', FREE, HELD, []],
    ['lost its line with a problem in another tab', HELD, EMPTY, EMPTY_SAID],
    ['was emptied in another tab', FREE, null, EMPTY_SAID],
    ['is empty', EMPTY, EMPTY, EMPTY_SAID],
  ])('sends a cart to its page that %s', async (_case, held, now, said) => {
    useCartStore().cart = held
    api.routes({ '/api/cart': () => now })

    expect(await enter()).toEqual(toCart())
    expect([reads(), toastAdd.mock.calls]).toEqual([1, said])
  })

  it.each([
    [HELD, toCart()],
    [FREE, undefined],
  ])('judges a cart that cannot be read as the store holds it', async (held, answer) => {
    useCartStore().cart = held
    api.routes({ '/api/cart': failWith(503, {}) })

    expect(await enter()).toEqual(answer)
    expect(reads()).toBe(1)
  })

  // Nobody knows that it is empty: neither the server's read nor this one got through.
  it('says that the cart could not be read, not that it is empty, when nothing is known of it', async () => {
    useCartStore().cart = null
    api.routes({ '/api/cart': failWith(503, {}) })

    expect(await enter()).toEqual(toCart())
    expect(toastAdd.mock.calls).toEqual([[{ title: 'Δεν φορτώθηκε το καλάθι σας', color: 'error' }]])
  })

  // The cart page says it (`usePaymentReturnNotice`): what a server that redirects puts in a toast is lost.
  it.each([
    ['canceled', 'true', EMPTY],
    ['canceled', 'true', HELD],
    ['error', 'declined', EMPTY],
    ['error', 'declined', HELD],
  ])('passes on that the payment ended with %s=%s, and says nothing of the cart', async (name, value, now) => {
    api.routes({ '/api/cart': now })

    expect(await enter(`/checkout?${name}=${value}&s=1`)).toEqual(toCart({ [name]: value }))
    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('lets a shopper go who chose another page while the cart was being read', async () => {
    const slow = Promise.withResolvers<unknown>()
    api.routes({ '/api/cart': () => slow.promise })
    const asked = enter()

    navigationTargetOf(useNuxtApp()).start(at('/contact'))
    slow.resolve(HELD)

    expect(await asked).toBeUndefined()
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it.each([
    ['a change of the address of a shopper who is in', false, '/checkout?at=payment', '/checkout'],
    ['the page the server let in', true, '/checkout', '/'],
  ])('asks nothing of %s', async (_case, hydrating, path, from) => {
    useCartStore().cart = null
    const nuxtApp = useNuxtApp()
    nuxtApp.isHydrating = hydrating
    try {
      expect(await enter(path, from)).toBeUndefined()
      expect(reads()).toBe(0)
    }
    finally {
      nuxtApp.isHydrating = false
    }
  })
})
