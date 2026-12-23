import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import SubmitError from '~/components/Checkout/SubmitError.vue'
import source from '~/components/Checkout/SubmitError.vue?raw'
import { makeOrder } from '~~/test/fixtures/order'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

/** The refusal's full round trip is `Storefront/CheckoutSubmitFailure.spec.ts`. */
const texts = componentTexts(source, 'SubmitError.vue')
const refusal = () => ({
  title: 'Refused',
  description: '',
  fieldErrors: [],
  serverFault: false,
  paymentInProgress: { retryAfterSeconds: 10 },
})

const button = (wrapper: VueWrapper, text: string) => wrapper.findAll('button').find(candidate => candidate.text() === text)

describe('Checkout/SubmitError', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  const mount = (props: { error?: CheckoutFailure | null, retryWait?: number, canRetry?: boolean } = {}) =>
    mountSuspended(SubmitError, { props: { error: refusal(), retryWait: 0, canRetry: true, ...props }, route: false })

  it.each([
    ['the wait is over but the order cannot be placed from this step', 0, false, '', 0],
    ['the wait is over', 0, true, texts.t('open'), 1],
  ])('when %s', async (_when, retryWait, canRetry, announced, retries) => {
    const wrapper = await mount({ retryWait, canRetry })

    await button(wrapper, texts.t('retry'))!.trigger('click')

    expect(wrapper.emitted('retry') ?? []).toHaveLength(retries)
    expect(wrapper.get('[role="status"]').text()).toBe(announced)
  })

  // An alert is read out whole on every change inside it.
  it('counts the wait down outside the alert, whose content stays as it is', async () => {
    const wrapper = await mount({ retryWait: 10 })
    const alert = wrapper.get('[role="alert"]').html()

    await wrapper.setProps({ retryWait: 9 })

    expect(button(wrapper, texts.t('retry_in', { time: '0:09' }))).toBeDefined()
    expect(wrapper.get('[role="alert"]').html()).toBe(alert)
    expect(wrapper.get('[role="alert"]').text()).not.toContain(texts.t('retry'))
  })

  describe('the link to the earlier order', () => {
    const UUID = '0b8e4c6a-5f0d-4a39-9d58-3f2b1c7a9e10'
    const ORDER_URL = `/api/orders/uuid/${UUID}`
    const UNTIL = new Date(Date.now() + 30 * 60_000).toISOString()
    const waiting = (overrides: Partial<OrderDetail> = {}) =>
      makeOrder({ uuid: UUID, user: null, isOnlinePayment: true, paymentStatus: 'PENDING', paymentHoldExpiresAt: UNTIL, ...overrides })
    const link = (wrapper: VueWrapper) => wrapper.findAll('a').find(candidate => candidate.text() === texts.t('earlier_order'))

    it('opens the order this browser placed, once Django says it still waits to be paid', async () => {
      rememberAwaitingPaymentOrder(UUID, UNTIL)
      let answer!: (order: OrderDetail) => void
      api.routes({ [ORDER_URL]: () => new Promise<OrderDetail>((resolve) => {
        answer = resolve
      }) })
      const wrapper = await mount()
      expect(link(wrapper)).toBeUndefined()

      answer(waiting())
      await flushPromises()

      expect(link(wrapper)!.attributes('href')).toBe(`/checkout/success/${UUID}`)
    })

    it.each([
      ['is paid', waiting({ paymentStatus: 'COMPLETED', paymentHoldExpiresAt: null })],
      ['is being paid', waiting({ paymentStatus: 'PROCESSING' })],
      ['cannot be read', failWith(500)],
      ['is no longer this browser\'s', failWith(403)],
    ])('is left out when the order %s', async (_what, answer) => {
      rememberAwaitingPaymentOrder(UUID, UNTIL)
      api.routes({ [ORDER_URL]: answer })

      const wrapper = await mount()
      await flushPromises()

      expect(api.callsTo(ORDER_URL)).toHaveLength(1)
      expect(link(wrapper)).toBeUndefined()
      expect(button(wrapper, texts.t('retry'))).toBeDefined()
    })

    it('takes no answer meant for a refusal before the one on the page', async () => {
      rememberAwaitingPaymentOrder(UUID, UNTIL)
      let answer!: (order: OrderDetail) => void
      api.routes({ [ORDER_URL]: () => new Promise<OrderDetail>((resolve) => {
        answer = resolve
      }) })
      const wrapper = await mount()
      api.routes({ [ORDER_URL]: failWith(500) })
      await wrapper.setProps({ error: refusal() })
      await flushPromises()

      answer(waiting())
      await flushPromises()

      expect(link(wrapper)).toBeUndefined()
    })

    it('asks nothing for another refusal, and drops the link of the one before', async () => {
      rememberAwaitingPaymentOrder(UUID, UNTIL)
      api.routes({ [ORDER_URL]: waiting() })
      const other = { ...refusal(), paymentInProgress: undefined }
      const wrapper = await mount({ error: other })
      await flushPromises()
      expect(api.callsTo(ORDER_URL)).toHaveLength(0)

      await wrapper.setProps({ error: refusal() })
      await flushPromises()
      expect(link(wrapper)).toBeDefined()

      api.routes({ [ORDER_URL]: failWith(500) })
      await wrapper.setProps({ error: refusal() })
      await flushPromises()
      expect(link(wrapper)).toBeUndefined()
    })
  })
})
