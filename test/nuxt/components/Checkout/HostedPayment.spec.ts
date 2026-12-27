import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import HostedPayment from '~/components/Checkout/HostedPayment.vue'
import source from '~/components/Checkout/HostedPayment.vue?raw'
import { makeOrder } from '~~/test/fixtures/order'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'

/**
 * The page of Stripe or of Viva: once mounted, the component asks Django for
 * it and sends the browser there. Stripe fills `{CHECKOUT_SESSION_ID}` into the
 * success URL itself, so the literal placeholder is the contract, and returns a
 * shopper who backs out to the cancelled checkout; Viva redirects to the URL of
 * its merchant portal, so for it they only satisfy Django's serializer
 * (`useOrderCheckoutSession`). `window.location` is replaced for each test: the
 * redirect must be observed, not performed.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())

mockNuxtImport('$api', () => api)

const ORIGIN = 'https://shop.test'
const ORDER_UUID = '00000000-0000-4006-8000-000000000005'

const ORDER = makeOrder({ id: 5, uuid: ORDER_UUID, email: 'maria@example.com' })

let location: { origin: string, href: string }

const SESSION = '/api/orders/5/create-checkout-session'

const texts = componentTexts(source, 'HostedPayment.vue')

const PROVIDERS = [
  { provider: 'stripe', name: 'Stripe' },
  { provider: 'viva_wallet', name: 'Viva Wallet' },
] as const

describe.each(PROVIDERS)('Checkout/HostedPayment at $name', ({ provider, name }) => {
  beforeEach(() => {
    location = { origin: ORIGIN, href: `${ORIGIN}/checkout` }
    vi.stubGlobal('location', location)
    api.routes({ [SESSION]: { checkoutUrl: 'https://pay.test/page?ref=1' } })
  })

  const mount = (props: Record<string, unknown> = {}) =>
    mountSuspended(HostedPayment, { route: false, props: { order: ORDER, provider, ...props } })

  const retry = (wrapper: VueWrapper) => wrapper.findAll('button').find(b => b.text() === texts.t('retry'))

  const said = (wrapper: VueWrapper) => wrapper.get('[role="status"]').text()

  it('says whose page it is, and nobody else\'s', async () => {
    const wrapper = await mount()

    expect(PROVIDERS.map(({ name }) => name).filter(name => wrapper.text().includes(name))).toEqual([name])
  })

  it('asks once for a page that returns to this order and to a cancelled checkout', async () => {
    await mount()
    await flushPromises()

    expect(api.callsTo(SESSION)).toEqual([{
      url: SESSION,
      options: {
        method: 'POST',
        body: {
          successUrl: `${ORIGIN}/checkout/success/${ORDER_UUID}?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: `${ORIGIN}/checkout?canceled=true`,
        },
        query: { uuid: ORDER_UUID },
      },
    }])
  })

  it('announces the redirect, then sends the browser to the session', async () => {
    const hrefWhenAnnounced: string[] = []

    await mount({ onRedirecting: () => hrefWhenAnnounced.push(location.href) })
    await flushPromises()

    expect(hrefWhenAnnounced).toEqual([`${ORIGIN}/checkout`])
    expect(location.href).toBe('https://pay.test/page?ref=1')
  })

  it.each([
    {
      case: 'refuses with a detail',
      answer: failWith(400, { detail: 'Η παραγγελία έχει ήδη πληρωθεί' }),
      message: 'Η παραγγελία έχει ήδη πληρωθεί',
    },
    {
      case: 'fails without a detail',
      answer: failWith(502),
      message: texts.t('checkout_session_error'),
    },
  ])('stays, reports and offers a retry when the server $case', async ({ answer, message }) => {
    api.routes({ [SESSION]: answer })

    const wrapper = await mount()
    await flushPromises()

    expect(wrapper.emitted('error')).toEqual([[expect.objectContaining({ description: message })]])
    expect(wrapper.emitted('redirecting')).toBeUndefined()
    expect(location.href).toBe(`${ORIGIN}/checkout`)
    expect(wrapper.text()).toContain(message)
    expect(retry(wrapper)).toBeDefined()
  })

  it('says the page is slow to open, not that anything failed, when the answer did not come in time', async () => {
    api.routes({ [SESSION]: () => {
      throw Object.assign(new Error('Gateway Timeout'), { status: 504, options: { method: 'POST' } })
    } })

    const wrapper = await mount()
    await flushPromises()

    expect(wrapper.text()).toContain('Το ελέγχουμε ακόμα')
    expect(wrapper.text()).toContain('Η σελίδα πληρωμής αργεί να ανοίξει.')
    expect(wrapper.text()).not.toContain('Αποτυχία')
    expect(retry(wrapper)).toBeDefined()
  })

  it('tries again from the retry button', async () => {
    api.routes({ [SESSION]: failWith(502) })
    const wrapper = await mount()
    await flushPromises()
    api.routes({ [SESSION]: { checkoutUrl: 'https://pay.test/page?ref=2' } })

    await retry(wrapper)!.trigger('click')
    await flushPromises()

    expect(api.callsTo(SESSION)).toHaveLength(2)
    expect(location.href).toBe('https://pay.test/page?ref=2')
    expect(wrapper.emitted('redirecting')).toHaveLength(1)
    expect(retry(wrapper)).toBeUndefined()
  })

  // The button is not off meanwhile (that would drop the focus), so it is the action that refuses the press.
  it('asks once however often the retry is pressed while it is answered, the button in its place, and says each try and its end', async () => {
    api.routes({ [SESSION]: failWith(502) })
    const wrapper = await mount()
    await flushPromises()
    expect(said(wrapper)).toBe(texts.t('not_opened'))

    let answer!: () => void
    const answered = new Promise<void>((resolve) => {
      answer = resolve
    })
    api.routes({ [SESSION]: async (...args: Parameters<ReturnType<typeof failWith>>) => {
      await answered
      return failWith(502)(...args)
    } })
    const button = retry(wrapper)!
    await button.trigger('click')
    await button.trigger('click')

    expect(retry(wrapper)!.element).toBe(button.element)
    expect([button.attributes('aria-disabled'), button.attributes('disabled')]).toEqual(['true', undefined])
    expect(said(wrapper)).toBe(texts.t('redirecting_to_checkout'))

    answer()
    await flushPromises()
    expect(api.callsTo(SESSION)).toHaveLength(2)
    expect(button.attributes('aria-disabled')).toBe('false')
    expect(said(wrapper)).toBe(texts.t('not_opened'))
    expect(wrapper.emitted('error')).toHaveLength(2)
  })
})
