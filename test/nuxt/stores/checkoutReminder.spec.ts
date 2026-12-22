import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { failWith } from '~~/test/helpers/api'
import { makeCart } from '~~/test/fixtures/cart'

/**
 * A guest's tick for checkout reminders: Django hears only of a committed,
 * valid address with the box ticked, hears of an untick at once, and in the
 * order the shopper acted.
 */

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const ENDPOINT = '/api/cart/checkout-reminder'

/** The requests made for the tick, as `METHOD address`. */
const requests = () => api.callsTo(ENDPOINT).map(({ options }) =>
  [options?.method, (options?.body as { email?: string } | undefined)?.email].filter(Boolean).join(' '))

/** Whether the box was ticked for the cart and not taken back, which every read of the cart says. */
let holds = false

/** Django: a POST keeps the consent and a DELETE forgets it, unless `answers` does something else. */
function serveDjango(answers: Partial<Record<'POST' | 'DELETE' | 'GET', () => unknown>> = {}) {
  api.routes({
    [ENDPOINT]: (_url: string, { method }: { method: 'POST' | 'DELETE' }) => {
      const answer = answers[method]
      if (answer) return answer()
      holds = method === 'POST'
      return undefined
    },
    '/api/cart': answers.GET ?? (() => makeCart({ checkoutReminderRequested: holds })),
  })
}

describe('useCheckoutReminderStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useCartStore().cart = makeCart()
    holds = false
    serveDjango()
  })

  it('sends nothing for an address while the box is unticked', async () => {
    const store = useCheckoutReminderStore()

    await store.commit('maria@example.com')

    expect(store.ticked).toBe(false)
    expect(requests()).toEqual([])
  })

  it('sends the ticked address once, and again only when it changes', async () => {
    const store = useCheckoutReminderStore()

    await store.setTicked(true, 'maria@example.com')
    await store.commit('maria@example.com')
    await store.commit('nikos@example.com')

    expect(requests()).toEqual(['POST maria@example.com', 'POST nikos@example.com'])
    expect(api.callsTo(ENDPOINT)[0]?.options?.body).toEqual({ email: 'maria@example.com', consent: true })
  })

  it('waits for an address before it asks, when the box is ticked first', async () => {
    const store = useCheckoutReminderStore()

    await store.setTicked(true, '')
    await store.commit('maria@')
    expect(requests()).toEqual([])
    await store.commit('maria@example.com')

    expect(requests()).toEqual(['POST maria@example.com'])
  })

  it('takes the sent address back when it stops being one', async () => {
    const store = useCheckoutReminderStore()
    await store.setTicked(true, 'maria@example.com')

    await store.commit('maria@')

    expect(store.ticked).toBe(true)
    expect(requests()).toEqual(['POST maria@example.com', 'DELETE'])
  })

  it('withdraws at once on untick, and asks nothing when nothing was sent', async () => {
    const store = useCheckoutReminderStore()

    await store.setTicked(true, '')
    await store.setTicked(false, '')
    expect(requests()).toEqual([])

    await store.setTicked(true, 'maria@example.com')
    await store.setTicked(false, 'maria@example.com')

    expect(store.ticked).toBe(false)
    expect(requests()).toEqual(['POST maria@example.com', 'DELETE'])
  })

  it('never lets the DELETE overtake the POST it takes back', async () => {
    let answer!: () => void
    api.routes({ [ENDPOINT]: (_url: string, options: { method: string }) => options?.method === 'POST'
      ? new Promise<void>((resolve) => { answer = resolve })
      : Promise.resolve(undefined) })
    const store = useCheckoutReminderStore()

    void store.setTicked(true, 'maria@example.com')
    await flushPromises()
    void store.setTicked(false, 'maria@example.com')
    await flushPromises()
    expect(requests()).toEqual(['POST maria@example.com'])
    answer()
    await flushPromises()

    expect(requests()).toEqual(['POST maria@example.com', 'DELETE'])
  })

  it('unticks a box whose save failed, and says so', async () => {
    api.routes({ [ENDPOINT]: (_url: string, options: { method: string }) => options?.method === 'POST' ? failWith(503)() : Promise.resolve(undefined) })
    const store = useCheckoutReminderStore()

    const failure = await store.setTicked(true, 'maria@example.com')

    expect(store.ticked).toBe(false)
    expect(failure?.kind).toBe('save')
  })

  it('ticks the box again when the withdrawal did not reach Django', async () => {
    serveDjango({ DELETE: failWith(503) })
    const store = useCheckoutReminderStore()
    await store.setTicked(true, 'maria@example.com')

    const failure = await store.setTicked(false, 'maria@example.com')

    expect(store.ticked).toBe(true)
    expect(failure?.kind).toBe('withdraw')
  })

  it('leaves the box unticked when only the answer to the withdrawal was lost', async () => {
    serveDjango({ DELETE: () => {
      holds = false
      return failWith(504)()
    } })
    const store = useCheckoutReminderStore()
    await store.setTicked(true, 'maria@example.com')

    const failure = await store.setTicked(false, 'maria@example.com')

    expect(store.ticked).toBe(false)
    expect(failure).toBeNull()
  })

  it('leaves the box ticked while nobody can say whether the withdrawal went through', async () => {
    serveDjango({ DELETE: failWith(503), GET: failWith(503) })
    const store = useCheckoutReminderStore()
    await store.setTicked(true, 'maria@example.com')

    const failure = await store.setTicked(false, 'maria@example.com')

    expect(store.ticked).toBe(true)
    expect(failure?.kind).toBe('withdraw')
  })

  it('sends the earlier address again when neither its change nor the withdrawal was answered', async () => {
    const store = useCheckoutReminderStore()
    await store.setTicked(true, 'maria@example.com')
    // Django may hold either address now.
    serveDjango({ POST: failWith(504), DELETE: failWith(503) })
    await store.commit('nikos@example.com')
    expect(store.ticked).toBe(true)

    serveDjango()
    await store.commit('maria@example.com')

    expect(requests()).toEqual([
      'POST maria@example.com', 'POST nikos@example.com', 'DELETE', 'POST maria@example.com',
    ])
  })

  it('shows a tick Django took although neither the save nor its withdrawal was answered', async () => {
    serveDjango({
      POST: () => {
        holds = true
        return failWith(504)()
      },
      DELETE: failWith(503),
    })
    const store = useCheckoutReminderStore()

    const failure = await store.setTicked(true, 'maria@example.com')

    expect(store.ticked).toBe(true)
    expect(failure).toBeNull()
  })

  // Clearing the field and unticking in one gesture: the change event comes
  // first, while the save is still on its way.
  it.each([
    ['cleared', ''],
    ['left half typed', 'maria@'],
  ])('withdraws an address on its way when the field was %s before the untick', async (_how, typed) => {
    let answer!: () => void
    api.routes({ [ENDPOINT]: (_url: string, options: { method: string }) => options?.method === 'POST'
      ? new Promise<void>((resolve) => { answer = resolve })
      : Promise.resolve(undefined) })
    const store = useCheckoutReminderStore()

    void store.setTicked(true, 'maria@example.com')
    await flushPromises()
    void store.commit(typed)
    void store.setTicked(false, typed)
    await flushPromises()
    answer()
    await flushPromises()

    expect(store.ticked).toBe(false)
    expect(requests()).toEqual(['POST maria@example.com', 'DELETE'])
  })

  it('sends an address again when it was retyped while its first save was failing', async () => {
    let refuse!: () => void
    let posts = 0
    api.routes({ [ENDPOINT]: (_url: string, options: { method: string }) => options?.method === 'POST' && ++posts === 1
      ? new Promise<void>((_resolve, reject) => { refuse = () => reject(new Error('offline')) })
      : Promise.resolve(undefined) })
    const store = useCheckoutReminderStore()

    void store.setTicked(true, 'maria@example.com')
    await flushPromises()
    void store.commit('nikos@example.com')
    void store.commit('maria@example.com')
    refuse()
    await flushPromises()

    expect(store.ticked).toBe(true)
    expect(requests()).toEqual(['POST maria@example.com', 'POST maria@example.com'])
  })

  // After a reload the app knows only what the cart says, never the address.
  describe('a consent Django already holds for the cart', () => {
    beforeEach(() => {
      useCartStore().cart = makeCart({ checkoutReminderRequested: true })
      holds = true
    })

    it('shows the box ticked, and sends nothing by itself', () => {
      const store = useCheckoutReminderStore()

      expect(store.ticked).toBe(true)
      expect(requests()).toEqual([])
    })

    it('replaces the stored address with the one the shopper commits', async () => {
      const store = useCheckoutReminderStore()

      await store.commit('nikos@example.com')

      expect(requests()).toEqual(['POST nikos@example.com'])
    })

    it('is not given again by an address typed after another tab took it back', async () => {
      const store = useCheckoutReminderStore()
      holds = false

      const failure = await store.commit('nikos@example.com')

      expect(requests()).toEqual([])
      expect(store.ticked).toBe(false)
      expect(failure).toBeNull()

      // A tick is a consent of its own.
      await store.setTicked(true, 'nikos@example.com')
      expect(requests()).toEqual(['POST nikos@example.com'])
    })

    it('sends no address while nobody can say whether the consent stands, and the next one once it does', async () => {
      serveDjango({ GET: failWith(503) })
      const store = useCheckoutReminderStore()

      const failure = await store.commit('nikos@example.com')
      expect(requests()).toEqual([])
      expect(store.ticked).toBe(true)
      expect(failure?.kind).toBe('save')

      serveDjango()
      await store.commit('nikos@example.com')
      expect(requests()).toEqual(['POST nikos@example.com'])
    })

    it('is withdrawn by an untick, the field still empty', async () => {
      const store = useCheckoutReminderStore()

      await store.setTicked(false, '')

      expect(store.ticked).toBe(false)
      expect(requests()).toEqual(['DELETE'])
    })

    it('is not shown again once the order exists', () => {
      const store = useCheckoutReminderStore()

      store.reset()

      expect(store.ticked).toBe(false)
    })
  })

  it('does not give a tick of this tab again once another tab took it back', async () => {
    const store = useCheckoutReminderStore()
    await store.setTicked(true, 'maria@example.com')
    holds = false

    await store.commit('nikos@example.com')

    expect(requests()).toEqual(['POST maria@example.com'])
    expect(store.ticked).toBe(false)
  })

  it('knows the tick given again while the first was on its way as one Django took', async () => {
    let answer!: () => void
    serveDjango({
      POST: () => new Promise<void>((resolve) => {
        answer = resolve
      }),
    })
    const store = useCheckoutReminderStore()
    void store.setTicked(true, 'maria@example.com')
    await flushPromises()
    void store.setTicked(false, 'maria@example.com')
    void store.setTicked(true, 'maria@example.com')
    answer()
    await flushPromises()

    // Another tab took it back: Django holds none.
    await store.commit('nikos@example.com')

    expect(requests()).toEqual(['POST maria@example.com'])
    expect(store.ticked).toBe(false)
  })

  it('starts unticked on another cart, and after an order', async () => {
    const store = useCheckoutReminderStore()
    await store.setTicked(true, 'maria@example.com')

    useCartStore().cart = makeCart({ id: 2 })
    expect(store.ticked).toBe(false)
    await store.commit('nikos@example.com')
    expect(requests()).toEqual(['POST maria@example.com'])

    await store.setTicked(true, 'maria@example.com')
    store.reset()
    expect(store.ticked).toBe(false)
  })
})
