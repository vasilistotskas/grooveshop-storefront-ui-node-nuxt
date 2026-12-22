import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'
import { makeCart } from '~~/test/fixtures/cart'

/**
 * A guest's tick for checkout reminders is a consent for one address. Django
 * is sent it once, with the address that stands at that moment; a change of
 * the address takes it back, and only a new tick gives another.
 */

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const ENDPOINT = '/api/cart/checkout-reminder'

/** The requests made for the tick, as `METHOD address`. */
const requests = () => api.callsTo(ENDPOINT).map(({ options }) =>
  [options?.method, (options?.body as { email?: string } | undefined)?.email].filter(Boolean).join(' '))

const MARIA = 'maria@example.com'
const NIKOS = 'nikos@example.com'

/** The address Django keeps for the cart, `null` for none; every read of the cart says only whether there is one. */
let kept: string | null = null

/** Django: a POST keeps the address and a DELETE forgets it, unless `answers` does something else. */
function serveDjango(answers: Partial<Record<'POST' | 'DELETE' | 'GET', () => unknown>> = {}) {
  api.routes({
    [ENDPOINT]: (_url: string, { method, body }: { method: 'POST' | 'DELETE', body?: { email: string } }) => {
      const answer = answers[method]
      if (answer) return answer()
      kept = body?.email ?? null
      return undefined
    },
    '/api/cart': answers.GET ?? (() => makeCart({ checkoutReminderRequested: kept !== null })),
  })
}

/** An answer that waits for the test to give it. */
function held() {
  let give!: () => void
  const answer = () => new Promise<void>((resolve) => {
    give = resolve
  })
  return { answer, give: () => give() }
}

/** The store of a tab whose cart was read from Django now. */
function openTab() {
  const pinia = createPinia()
  setActivePinia(pinia)
  setTenant()
  useCartStore().cart = makeCart({ checkoutReminderRequested: kept !== null })
  return useCheckoutReminderStore()
}

describe('useCheckoutReminderStore', () => {
  beforeEach(() => {
    kept = null
    serveDjango()
  })

  describe('a tick', () => {
    it('sends nothing for an address while the box is unticked', async () => {
      const store = openTab()

      await store.commit(MARIA)

      expect(store.ticked).toBe(false)
      expect(requests()).toEqual([])
    })

    it('is sent once, with the address in the field, however often that address is set again', async () => {
      const store = openTab()

      await store.setTicked(true, MARIA)
      await store.commit(MARIA)

      expect(store.ticked).toBe(true)
      expect(requests()).toEqual([`POST ${MARIA}`])
      expect(api.callsTo(ENDPOINT)[0]?.options?.body).toEqual({ email: MARIA, consent: true })
    })

    it('waits for the first valid address when the field holds none', async () => {
      const store = openTab()

      await store.setTicked(true, '')
      await store.commit('maria@')
      expect(store.ticked).toBe(true)
      expect(requests()).toEqual([])
      await store.commit(MARIA)

      expect(store.ticked).toBe(true)
      expect(store.needsNewTick).toBe(false)
      expect(requests()).toEqual([`POST ${MARIA}`])
    })

    it('that was taken back before its turn is not sent', async () => {
      const first = held()
      serveDjango({ DELETE: first.answer })
      const store = openTab()

      void store.setTicked(false, MARIA)
      await flushPromises()
      void store.setTicked(true, MARIA)
      void store.setTicked(false, MARIA)
      first.give()
      await flushPromises()
      first.give()
      await flushPromises()

      expect(requests()).toEqual(['DELETE', 'DELETE'])
    })
  })

  describe('a change of the address after the tick was sent', () => {
    it.each([
      ['another address', NIKOS],
      ['an empty field', ''],
      ['half an address', 'maria@'],
    ])('takes the consent back and unticks the box: %s', async (_what, typed) => {
      const store = openTab()
      await store.setTicked(true, MARIA)

      const failure = await store.commit(typed)

      expect(failure).toBeNull()
      expect(store.ticked).toBe(false)
      expect(store.needsNewTick).toBe(true)
      expect(requests()).toEqual([`POST ${MARIA}`, 'DELETE'])
    })

    it('unticks at once, and follows the save still on its way', async () => {
      const save = held()
      serveDjango({ POST: save.answer })
      const store = openTab()
      void store.setTicked(true, MARIA)
      await flushPromises()

      void store.commit(NIKOS)
      await flushPromises()
      expect(store.ticked).toBe(false)
      expect(requests()).toEqual([`POST ${MARIA}`])
      save.give()
      await flushPromises()

      expect(requests()).toEqual([`POST ${MARIA}`, 'DELETE'])
    })

    it('needs a new tick, which is sent with the new address', async () => {
      const store = openTab()
      await store.setTicked(true, MARIA)
      await store.commit(NIKOS)

      await store.setTicked(true, NIKOS)

      expect(store.ticked).toBe(true)
      expect(store.needsNewTick).toBe(false)
      expect(requests()).toEqual([`POST ${MARIA}`, 'DELETE', `POST ${NIKOS}`])
    })

    it('never sends the one tick again, not even for the address it was given for', async () => {
      const store = openTab()
      await store.setTicked(true, '')
      await store.commit(MARIA)
      await store.commit('maria@')
      expect(store.needsNewTick).toBe(true)

      await store.commit(MARIA)

      // The field is as it was: no new address to tick for.
      expect(store.needsNewTick).toBe(false)
      expect(store.ticked).toBe(false)
      expect(requests()).toEqual([`POST ${MARIA}`, 'DELETE'])
    })

    it('leaves the box ticked, with no word of a new tick, when the withdrawal did not reach Django', async () => {
      serveDjango({ DELETE: failWith(503) })
      const store = openTab()
      await store.setTicked(true, MARIA)

      const failure = await store.commit(NIKOS)

      expect(failure?.kind).toBe('withdraw')
      expect(store.ticked).toBe(true)
      expect(store.needsNewTick).toBe(false)

      // Whose address Django holds is not the field's: the next change tries again.
      serveDjango()
      await store.commit(MARIA)
      expect(store.ticked).toBe(false)
      expect(kept).toBeNull()
    })
  })

  describe('an untick', () => {
    it.each([
      ['nothing was sent', '', []],
      ['an address was sent', MARIA, [`POST ${MARIA}`]],
    ])('always tells Django: %s', async (_when, email, before) => {
      const store = openTab()
      await store.setTicked(true, email)

      await store.setTicked(false, email)

      expect(store.ticked).toBe(false)
      expect(store.needsNewTick).toBe(false)
      expect(requests()).toEqual([...before, 'DELETE'])
    })

    it('never overtakes the save it takes back', async () => {
      const save = held()
      serveDjango({ POST: save.answer })
      const store = openTab()

      void store.setTicked(true, MARIA)
      await flushPromises()
      void store.setTicked(false, MARIA)
      await flushPromises()
      expect(requests()).toEqual([`POST ${MARIA}`])
      save.give()
      await flushPromises()

      expect(requests()).toEqual([`POST ${MARIA}`, 'DELETE'])
    })

    it('ticks the box again when it did not reach Django', async () => {
      serveDjango({ DELETE: failWith(503) })
      const store = openTab()
      await store.setTicked(true, MARIA)

      const failure = await store.setTicked(false, MARIA)

      expect(store.ticked).toBe(true)
      expect(failure?.kind).toBe('withdraw')
    })

    it('stays when only its answer was lost', async () => {
      serveDjango({ DELETE: () => {
        kept = null
        return failWith(504)()
      } })
      const store = openTab()
      await store.setTicked(true, MARIA)

      const failure = await store.setTicked(false, MARIA)

      expect(store.ticked).toBe(false)
      expect(failure).toBeNull()
    })

    it('ticks the box again while nobody can say whether it reached Django', async () => {
      serveDjango({ DELETE: failWith(503), GET: failWith(503) })
      const store = openTab()
      await store.setTicked(true, MARIA)

      const failure = await store.setTicked(false, MARIA)

      expect(store.ticked).toBe(true)
      expect(failure?.kind).toBe('withdraw')
    })
  })

  describe('a save that failed', () => {
    it('unticks the box, says so and leaves nothing kept', async () => {
      serveDjango({ POST: failWith(503) })
      const store = openTab()

      const failure = await store.setTicked(true, MARIA)

      expect(store.ticked).toBe(false)
      expect(store.needsNewTick).toBe(false)
      expect(failure?.kind).toBe('save')
      expect(requests()).toEqual([`POST ${MARIA}`, 'DELETE'])
    })

    it('shows the tick Django took although neither it nor the withdrawal was answered', async () => {
      serveDjango({
        POST: () => {
          kept = MARIA
          return failWith(504)()
        },
        DELETE: failWith(503),
      })
      const store = openTab()

      const failure = await store.setTicked(true, MARIA)

      expect(store.ticked).toBe(true)
      expect(failure).toBeNull()
    })

    it('unticks the box while the server cannot be reached at all', async () => {
      serveDjango({ POST: failWith(503), DELETE: failWith(503), GET: failWith(503) })
      const store = openTab()

      const failure = await store.setTicked(true, MARIA)

      expect(store.ticked).toBe(false)
      expect(failure?.kind).toBe('save')
    })
  })

  // After a reload the app knows only what the cart says, never the address.
  describe('a tick the cart already says was given', () => {
    beforeEach(() => {
      kept = MARIA
    })

    it('shows the box ticked, and sends nothing by itself', () => {
      const store = openTab()

      expect(store.ticked).toBe(true)
      expect(requests()).toEqual([])
    })

    it('is taken back by an address typed since, which cannot be told from another', async () => {
      const store = openTab()

      await store.commit(NIKOS)

      expect(store.ticked).toBe(false)
      expect(store.needsNewTick).toBe(true)
      expect(requests()).toEqual(['DELETE'])
    })

    it('is taken back by an untick, the field still empty', async () => {
      const store = openTab()

      await store.setTicked(false, '')

      expect(store.ticked).toBe(false)
      expect(requests()).toEqual(['DELETE'])
    })
  })

  describe('two tabs on one cart', () => {
    it('gives no consent again from a tab whose tick another one took back', async () => {
      const first = openTab()
      await first.setTicked(true, MARIA)
      const second = openTab()
      expect(second.ticked).toBe(true)
      await second.setTicked(false, '')

      await first.commit(NIKOS)

      expect(requests().filter(request => request.startsWith('POST'))).toEqual([`POST ${MARIA}`])
      expect(kept).toBeNull()
      expect(first.ticked).toBe(false)
    })

    it('takes back what the other tab gave when this one is unticked, though it sent nothing', async () => {
      const first = openTab()
      await first.setTicked(true, '')
      const second = openTab()
      await second.setTicked(true, NIKOS)
      expect(kept).toBe(NIKOS)

      await first.setTicked(false, '')

      expect(kept).toBeNull()
    })
  })

  describe('once the order exists', () => {
    it('starts unticked at once when the cart went with it', async () => {
      kept = MARIA
      const store = openTab()

      store.reset()

      expect(store.ticked).toBe(false)
    })

    it('waits for the request on its way, then shows what the cart says, when the cart stays until it is paid', async () => {
      const save = held()
      serveDjango({ POST: save.answer })
      const store = openTab()
      void store.setTicked(true, MARIA)
      await flushPromises()

      void store.resetOnceSettled()
      await flushPromises()
      expect(store.ticked).toBe(true)
      save.give()
      await flushPromises()
      expect(store.ticked).toBe(false)

      // The checkout reads the cart again when the shopper comes back unpaid.
      useCartStore().cart = makeCart({ checkoutReminderRequested: true })
      expect(store.ticked).toBe(true)
    })

    it('reads the cart again after a request on its way, for a form shown before it landed', async () => {
      const save = held()
      serveDjango({ POST: save.answer })
      const store = openTab()
      void store.setTicked(true, MARIA)
      await flushPromises()
      void store.resetOnceSettled()
      // Back on the form: this read comes before Django took the tick.
      useCartStore().cart = makeCart()

      kept = MARIA
      save.give()
      await flushPromises()

      expect(store.ticked).toBe(true)
    })

    it('reads no cart when no request was on its way', async () => {
      const store = openTab()
      await store.setTicked(true, MARIA)

      await store.resetOnceSettled()

      expect(store.ticked).toBe(false)
      expect(api.callsTo('/api/cart')).toEqual([])
    })

    it('forgets a request for a new tick with it', async () => {
      const store = openTab()
      await store.setTicked(true, MARIA)
      await store.commit(NIKOS)

      await store.resetOnceSettled()

      expect(store.needsNewTick).toBe(false)
    })

    it('keeps what the shopper did after it', async () => {
      const save = held()
      serveDjango({ POST: save.answer })
      const store = openTab()
      void store.setTicked(true, MARIA)
      await flushPromises()
      void store.resetOnceSettled()

      void store.setTicked(false, MARIA)
      void store.setTicked(true, NIKOS)
      save.give()
      await flushPromises()
      save.give()
      await flushPromises()

      expect(store.ticked).toBe(true)
      expect(requests()).toEqual([`POST ${MARIA}`, 'DELETE', `POST ${NIKOS}`])
    })

    it('starts unticked on another cart', async () => {
      const store = openTab()
      await store.setTicked(true, MARIA)

      useCartStore().cart = makeCart({ id: 2 })
      expect(store.ticked).toBe(false)
      await store.commit(NIKOS)

      expect(requests()).toEqual([`POST ${MARIA}`])
    })
  })
})
