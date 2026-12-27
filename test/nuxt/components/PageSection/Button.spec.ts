import type { MockInstance } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
import AddToCart from '~/components/PageSection/Action/AddToCart.vue'
import PageSectionButton from '~/components/PageSection/Button.vue'
import { makeCart } from '~~/test/fixtures/cart'
import { makeProductCard } from '~~/test/fixtures/product'
import { makePromotion } from '~~/test/fixtures/promotion'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * A section's button, drawn from its settings as a section receives them
 * (`useButtonElement`): a link, or an action on the page.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd, update: vi.fn(), remove: vi.fn(), toasts: { value: [] } }))

const { loggedIn } = await vi.hoisted(async () => ({ loggedIn: (await import('vue')).ref(false) }))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user: ref({ id: 7 }),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

let writeText: MockInstance<Clipboard['writeText']>

vi.mock('~/components/Account/Login/FormModal.vue', async () => (await import('~~/test/helpers/signInDialog')).signInDialog('default-sign-in'))
vi.mock('~/components/variants/webside/Account/Login/FormModal.vue', async () => (await import('~~/test/helpers/signInDialog')).signInDialog('webside-sign-in'))

const LOOK: ButtonElementLook = { color: 'secondary', variant: 'solid', size: 'xl' }
const GIVEN: ButtonElementGiven = { label: 'Όλα τα προϊόντα', to: '/products' }
const product = makeProductCard({ id: 5, stock: 4 })
const NAME = product.translations.el!.name!
const LOOKUP = '/api/products/favourites/favourites-by-products'

async function mount(part: ButtonElementProps, given?: ButtonElementGiven) {
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      const read = useButtonElement()
      return () => {
        const button = read(part, LOOK, given)
        return h('div', button ? [h(PageSectionButton, { button, class: 'mt-1' })] : [])
      }
    },
  }), { route: false })
  await flushPromises()
  return wrapper
}

const ok = <T>(value: T) => ({ status: 'ok' as const, value })

beforeEach(() => {
  setTenant()
  toastAdd.mockClear()
  writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  loggedIn.value = false
  useUserStore().clearAccountState()
  useCartStore().cart = makeCart({ items: [] })
  api.routes({ [LOOKUP]: [] })
})

describe('a button that leads somewhere', () => {
  it('is a link, with what the section adds', async () => {
    const link = (await mount({ label: 'Δες τα', to: '/products' })).get('a')

    expect([link.text(), link.attributes('href'), link.classes('mt-1')]).toEqual(['Δες τα', '/products', true])
  })
})

describe('a button with nothing to act on', () => {
  it.each([
    ['a product that is gone', { kind: 'addToCart', product: { status: 'missing' } }],
    ['a read that failed', { kind: 'addToFavourites', product: { status: 'failed' } }],
    ['a store without the feature', { kind: 'addToCart' }],
    ['an offer that ended', { kind: 'copyCode', promotion: { status: 'missing' } }],
    ['an offer without a code', { kind: 'copyCode', promotion: ok(makePromotion({ code: null })) }],
  ] as const)('draws nothing for %s, never the section\'s own link', async (_, action) => {
    const wrapper = await mount({ label: 'Πάρε το', action: action as ButtonElementAction }, GIVEN)

    expect(wrapper.findAll('a, button')).toHaveLength(0)
  })
})

describe('a button that adds to the cart', () => {
  const action: ButtonElementAction = { kind: 'addToCart', product: ok(product) }

  it('is a button named by its words and the product, in the look of its section', async () => {
    const button = (await mount({ label: 'Πάρε το', action })).get('button')

    expect([button.attributes('type'), button.text(), button.attributes('aria-label')]).toEqual(['button', 'Πάρε το', `Πάρε το: ${NAME}`])
    expect(button.classes()).toEqual(expect.arrayContaining(['bg-(--ui-secondary)', 'mt-1']))
  })

  it('has words of its own when the merchant wrote none, not the section\'s', async () => {
    expect((await mount({ action }, GIVEN)).get('button').text()).toBe('Στο καλάθι')
  })

  it('adds one of the product through the store\'s cart', async () => {
    const add = vi.spyOn(useCartStore(), 'createCartItem').mockResolvedValue(undefined as never)

    await (await mount({ label: 'Πάρε το', action })).get('button').trigger('click')
    await flushPromises()

    expect(add.mock.calls).toEqual([[{ product: 5, quantity: 1 }]])
    add.mockRestore()
  })

  it.each([
    ['sold out', makeProductCard({ id: 5, stock: 0 })],
    ['no longer sold', makeProductCard({ id: 5, stock: 4, active: false })],
  ])('says a product %s is unavailable, whatever look was chosen', async (_, gone) => {
    const button = (await mount({ label: 'Πάρε το', color: 'primary', variant: 'solid', action: { kind: 'addToCart', product: ok(gone) } })).get('button')

    expect([button.text(), button.attributes('disabled')]).toEqual(['Μη διαθέσιμο', ''])
    expect(button.classes()).not.toContain('bg-primary')
  })

  it('stops once the cart holds all it can have, and starts as the server drew it: without the cart', async () => {
    useCartStore().cart = makeCart({ items: [{ id: 9, quantity: 4, availableQuantity: 4, product: { id: 5 } }] })
    const drawn: [string, unknown][] = []
    await mountSuspended(AddToCart, {
      props: { action: { kind: 'addToCart', product }, label: 'Πάρε το' },
      slots: { default: ({ label, control }: ButtonActionDrawing) => {
        drawn.push([label, control.disabled])
        return h('i')
      } },
      route: false,
    })
    await flushPromises()

    expect(drawn).toEqual([['Πάρε το', false], ['Μη διαθέσιμο', true]])
  })
})

describe('a button that saves to the favourites', () => {
  const action: ButtonElementAction = { kind: 'addToFavourites', product: ok(product) }

  it.each([
    ['test', 'default-sign-in'],
    ['webside', 'webside-sign-in'],
  ])('asks a guest to sign in, with the sign-in of the design of %s, and sends nothing', async (schemaName, dialog) => {
    setTenant({ schemaName })
    const wrapper = await mount({ action })
    expect(document.querySelector(`[data-test=${dialog}]`) ?? wrapper.find(`[data-test=${dialog}]`).exists()).toBeFalsy()

    await wrapper.get('button').trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.html() + document.body.innerHTML).toContain(dialog))

    expect(api.callsTo('/api/products/favourites')).toEqual([])
  })

  it('is pressed, with a full heart and the same name, once the product is a favourite', async () => {
    loggedIn.value = true
    const wrapper = await mount({ label: 'Το θέλω', action })
    const state = () => {
      const button = wrapper.get('button')
      return [button.attributes('aria-pressed'), button.attributes('aria-label'), button.html().includes('heart-solid')]
    }
    expect(state()).toEqual(['false', `Το θέλω: ${NAME}`, false])

    useUserStore().favouriteProductIds = { 5: 11 }
    await flushPromises()

    expect(state()).toEqual(['true', `Το θέλω: ${NAME}`, true])
  })
})

describe('a button the merchant turned off', () => {
  it.each([
    ['addToCart', { kind: 'addToCart', product: ok(product) }],
    ['addToFavourites', { kind: 'addToFavourites', product: ok(product) }],
    ['copyCode', { kind: 'copyCode', promotion: ok(makePromotion({ code: 'WELCOME10' })) }],
  ] as [string, ButtonElementAction][])('stays off whatever its action allows, %s', async (_, action) => {
    const wrapper = await mount({ label: 'Σύντομα', action, disabled: true })
    await vi.waitFor(() => expect(wrapper.find('button').exists()).toBe(true))

    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
  })
})

describe('a button that copies an offer\'s code', () => {
  const action: ButtonElementAction = { kind: 'copyCode', promotion: ok(makePromotion({ code: 'SUMMER10' })) }

  it('shows the code, copies it and says so', async () => {
    const button = (await mount({ label: 'Πάρε τον κωδικό', action })).get('button')
    expect(button.text()).toBe('Πάρε τον κωδικόSUMMER10')

    await button.trigger('click')
    await flushPromises()

    expect(writeText.mock.calls).toEqual([['SUMMER10']])
    expect(toastAdd.mock.calls).toEqual([[expect.objectContaining({ title: 'Ο κωδικός αντιγράφηκε', description: 'SUMMER10', color: 'success' })]])
  })

  it('gives the code where the browser refuses, and never says it was copied', async () => {
    writeText.mockRejectedValue(new DOMException('Write permission denied.', 'NotAllowedError'))

    await (await mount({ action })).get('button').trigger('click')
    await flushPromises()

    expect(toastAdd.mock.calls).toEqual([[expect.objectContaining({ title: 'Δεν έγινε αντιγραφή', description: 'SUMMER10', color: 'warning' })]])
  })
})
