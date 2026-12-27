import { describe, expect, it, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import QuantitySelector from '~/components/Quantity/Selector.vue'
import { useCartStore } from '~/stores/cart'
import { makeCart } from '~~/test/fixtures/cart'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The cart stepper of every design (webside's cart line mounts it too):
 * each change is written at once, and its +/- buttons are disabled until
 * that write lands, so a burst of taps cannot run the line ahead of the
 * cart. A value typed during a write is sent after it, the newest only. A
 * refused write goes back to the cart's own quantity and says why.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const toast = vi.hoisted(() => ({ add: vi.fn(), remove: vi.fn(), update: vi.fn(), clear: vi.fn() }))

mockNuxtImport('$api', () => api)
mockNuxtImport('useToast', () => () => toast)

/** What Django holds: a PUT moves it and answers with the cart. */
let serverQuantity = 2

const cartWith = (quantity: number) =>
  makeCart({ items: [{ id: 1, quantity, product: { stock: 5 } }] })

const putsTo = () => api.callsTo('/api/cart/items/1').filter(call => call.options?.method === 'PUT')

/** A PUT that lands only when the test says so. */
function slowWrites() {
  const landings: Array<() => void> = []
  api.routes({
    '/api/cart': () => cartWith(serverQuantity),
    '/api/cart/items/1': (_url: string, options: any) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(options.signal.reason))
      landings.push(() => {
        serverQuantity = options.body.quantity
        resolve(cartWith(serverQuantity))
      })
    }),
  })
  return { land: () => landings.shift()?.() }
}

describe('Quantity/Selector', () => {
  beforeEach(() => {
    setTenant()
    toast.add.mockClear()
    serverQuantity = 2
    useCartStore().cart = cartWith(serverQuantity)
    api.routes({
      '/api/cart': () => cartWith(serverQuantity),
      '/api/cart/items/1': (_url: string, options: any) => {
        serverQuantity = options.body.quantity
        return cartWith(serverQuantity)
      },
    })
  })

  async function mountStepper(props: { max?: number } = {}) {
    const wrapper = await mountSuspended(QuantitySelector, { route: false, props: { max: 5, cartItemId: 1, label: 'Ποσότητα: Φορτιστής', ...props } })
    const input = wrapper.findComponent({ name: 'UInputNumber' })
    const spinbutton = () => wrapper.find('[role="spinbutton"]')
    // reka steps on a pointer press, not a click.
    const tap = async (el: ReturnType<typeof button>) => {
      await el.trigger('pointerdown', { button: 0, pointerId: 1, pointerType: 'mouse' })
      window.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerId: 1, pointerType: 'mouse' }))
    }
    const button = (label: 'Αύξηση' | 'Μείωση') => wrapper.find(`button[aria-label="${label}"]`)
    return { wrapper, input, spinbutton, button, tap }
  }

  it('is named after the line whose quantity it is', async () => {
    const { spinbutton } = await mountStepper()

    expect(spinbutton().attributes('aria-label')).toBe('Ποσότητα: Φορτιστής')
  })

  it('shows the line quantity and caps the stepper at the stock it was given', async () => {
    const { spinbutton } = await mountStepper()

    expect(spinbutton().attributes('aria-valuenow')).toBe('2')
    expect(spinbutton().attributes('aria-valuemax')).toBe('5')
  })

  // Django takes no number for such a line, one that is not sold included.
  it('is closed on a line that can have none, and still says how many it asks for', async () => {
    const { button, spinbutton } = await mountStepper({ max: 0 })

    expect([button('Μείωση'), button('Αύξηση'), spinbutton()].map(part => part.attributes('disabled'))).toEqual(['', '', ''])
    expect(spinbutton().attributes('aria-valuenow')).toBe('2')
    expect(putsTo()).toEqual([])
  })

  it('goes down to what the line can have when that is less than it asks for', async () => {
    const { button, tap } = await mountStepper({ max: 1 })

    await tap(button('Μείωση'))
    await flushPromises()

    expect(putsTo().map(({ options }) => options.body)).toEqual([{ quantity: 1 }])
  })

  it('writes a change at once', async () => {
    const { input } = await mountStepper()

    await input.setValue(3)
    await flushPromises()

    expect(putsTo()).toEqual([
      { url: '/api/cart/items/1', options: expect.objectContaining({ method: 'PUT', body: { quantity: 3 } }) },
    ])
  })

  it('holds its buttons until the write lands, so a burst of taps sends nothing more', async () => {
    const { land } = slowWrites()
    const { button, spinbutton, tap } = await mountStepper()

    await tap(button('Αύξηση'))
    await flushPromises()

    expect(putsTo().map(call => call.options.body)).toEqual([{ quantity: 3 }])
    expect(button('Αύξηση').attributes('disabled')).toBeDefined()
    expect(button('Μείωση').attributes('disabled')).toBeDefined()

    for (let i = 0; i < 5; i++) await tap(button('Αύξηση'))
    await flushPromises()
    expect(putsTo()).toHaveLength(1)

    land()
    await flushPromises()

    expect(putsTo()).toHaveLength(1)
    expect(spinbutton().attributes('aria-valuenow')).toBe('3')
    expect(button('Αύξηση').attributes('disabled')).toBeUndefined()
  })

  it('says nothing and sends nothing more when the cart was let go during a write', async () => {
    const logged = vi.spyOn(log, 'error')
    slowWrites()
    const { input } = await mountStepper()
    await input.setValue(3)
    await flushPromises()
    await input.setValue(4)

    await useCartStore().cleanCartState()
    await flushPromises()

    expect([putsTo().length, toast.add.mock.calls, logged.mock.calls]).toEqual([1, [], []])
  })

  it('sends a value typed during a write once it lands, the newest only', async () => {
    const { land } = slowWrites()
    const { input } = await mountStepper()

    await input.setValue(3)
    await flushPromises()
    await input.setValue(4)
    await input.setValue(5)
    await flushPromises()

    expect(putsTo().map(call => call.options.body)).toEqual([{ quantity: 3 }])

    land()
    await flushPromises()

    expect(putsTo().map(call => call.options.body)).toEqual([{ quantity: 3 }, { quantity: 5 }])

    // Let the second write land too: the store outlives this test.
    land()
    await flushPromises()
  })

  it.each([
    { case: 'above the stock', value: 6 },
    { case: 'below one', value: 0 },
  ])('writes nothing for a value $case', async ({ value }) => {
    const { input } = await mountStepper()

    await input.setValue(value)
    await flushPromises()

    expect(putsTo()).toHaveLength(0)
  })

  it('goes back to the cart quantity and says why when the write is refused', async () => {
    api.routes({
      '/api/cart': () => cartWith(serverQuantity),
      '/api/cart/items/1': () => {
        throw Object.assign(new Error('Bad Request'), {
          status: 400,
          data: { nonFieldErrors: ['Διαθέσιμα μόνο 3 τεμάχια'] },
        })
      },
    })
    const { input, spinbutton } = await mountStepper()

    await input.setValue(4)
    await flushPromises()

    expect(spinbutton().attributes('aria-valuenow')).toBe('2')
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ description: 'Διαθέσιμα μόνο 3 τεμάχια', color: 'error' }))
  })

  it('follows the cart when another tab changes the line', async () => {
    const { spinbutton } = await mountStepper()

    useCartStore().cart = cartWith(4)
    await flushPromises()

    expect(spinbutton().attributes('aria-valuenow')).toBe('4')
  })
})
