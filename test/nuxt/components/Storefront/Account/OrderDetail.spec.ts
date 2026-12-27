import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import type { Component } from 'vue'
import { createError, getQuery } from 'h3'
import OrderDetailPage from '~/components/Storefront/Account/OrderDetail.vue'
import WebsideOrderDetailPage from '~/components/variants/webside/Storefront/Account/OrderDetail.vue'
import { makeAcsShipment, makeAcsStation, makeAcsTrackingEvent } from '~~/test/fixtures/acs'
import { makeBoxNowLocker, makeBoxNowParcelEvent, makeBoxNowShipment } from '~~/test/fixtures/boxnow'
import type { OrderDetail } from '~~/shared/openapi/types.gen'
import { makeOrder, makeOrderItem } from '~~/test/fixtures/order'
import { makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { failWith } from '~~/test/helpers/api'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { componentTexts } from '~~/test/helpers/componentTexts'
import payNowSource from '~/components/Order/PayNow.vue?raw'
import stillCheckingSource from '~/components/Checkout/StillChecking.vue?raw'
import orderDetailSource from '~/components/Storefront/Account/OrderDetail.vue?raw'
import websideOrderDetailSource from '~/components/variants/webside/Storefront/Account/OrderDetail.vue?raw'
import { trees } from '~~/test/helpers/trees'

/**
 * One order: its progress, one timeline of the store's steps and the
 * carrier's scans (newest first), where it is going, its items and
 * totals, the payment, and the order's own actions — the invoice, buy
 * again, and cancel behind a confirmation. The webside page draws
 * it its own way (a stepper, collapsible sections) and shares the request,
 * the invoice and buy again with the shop's: only those run on both trees.
 */
const state = vi.hoisted(() => ({ order: null as unknown }))
const { cancelOrder, reorder, useReorderMock, toastAdd } = vi.hoisted(() => {
  const reorder = vi.fn((_id: number) => Promise.resolve())
  return {
    cancelOrder: vi.fn((_id: number) => Promise.resolve({})),
    reorder,
    useReorderMock: vi.fn((_options?: unknown) => ({ reorder, reordering: ref(null) })),
    toastAdd: vi.fn(),
  }
})
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())

mockNuxtImport('$api', () => api)
mockNuxtImport('useRoute', () => () => ({ name: 'account-orders-id___el', params: { id: '3' }, query: {}, path: '/account/orders/3', fullPath: '/account/orders/3', hash: '', meta: {}, matched: [] }))
mockNuxtImport('useOrder', () => () => ({ cancelOrder }))
mockNuxtImport('useReorder', () => useReorderMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

let fetches = 0
let asked: Record<string, unknown> = {}

beforeEach(() => {
  fetches = 0
  asked = {}
  setTenant({ loyaltyEnabled: true })
  setTenantFeatures({ loyalty: true })
  state.order = makeOrder({ id: 3 })
  clearNuxtData('order3')
  registerEndpoint('/api/orders/3', (event) => {
    fetches++
    asked = getQuery(event)
    return state.order
  })
})

async function mountPage(C: Component = OrderDetailPage) {
  const wrapper = await mountSuspended(C)
  await flushPromises()
  return wrapper
}

const timelineTitles = (wrapper: VueWrapper) =>
  wrapper.findAll('section ol').at(-1)!.findAll('li').map(entry => entry.get('p').text())
const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button, a').find(control => control.text() === label)

describe.each(trees(OrderDetailPage, WebsideOrderDetailPage))('$tree Storefront/Account/OrderDetail', ({ tree, C }) => {
  const defaultOnly = tree === 'default'
  const reorderLabel = () => defaultOnly
    ? 'Αγόρασέ τα ξανά'
    : inlineCopy('app/components/variants/webside/Storefront/Account/OrderDetail.vue').reorder.cta

  // Art. 11a of Directive 2011/83/EU: the order's own page offers it.
  it('offers the withdrawal function while something on the order is open to it', async () => {
    registerEndpoint('/api/orders/3/withdrawal-eligibility', () => makeWithdrawalEligibility())
    registerEndpoint('/api/orders/3/withdrawals', () => [])
    clearNuxtData(['order-withdrawal-eligibility:3', 'order-withdrawals:3'])

    const wrapper = await mountPage(C)

    await vi.waitFor(() => expect(button(wrapper, 'Υπαναχώρηση από τη σύμβαση εδώ')).toBeDefined())
  })

  // Partly refunded after the money arrived is paid; a charge booked for
  // review, partly refunded, never was.
  const PARTLY_REFUNDED = [{ paymentMethod: 'stripe', paid: true }, { paymentMethod: '', paid: false }]
  const partlyRefunded = (paymentMethod: string) =>
    makeOrder({ id: 3, isPaid: false, paymentStatus: 'PARTIALLY_REFUNDED', paymentStatusDisplay: 'Μερική επιστροφή', paymentMethod })

  it.runIf(defaultOnly).each(PARTLY_REFUNDED)('totals a partly refunded order as paid ($paid) when its gateway is "$paymentMethod"', async ({ paymentMethod, paid }) => {
    state.order = partlyRefunded(paymentMethod)
    const wrapper = await mountPage(C)

    const totals = wrapper.findAll('dl > div').map(row => row.get('dt').text())
    expect(totals.at(-1)).toBe(paid ? 'Πληρώθηκαν' : 'Σύνολο')
    const badge = wrapper.findAllComponents({ name: 'UBadge' }).find(found => found.props('label') === 'Μερική επιστροφή')!
    expect(badge.props('color')).toBe(paid ? 'success' : 'warning')
  })

  it.runIf(!defaultOnly).each(PARTLY_REFUNDED)('badges a partly refunded order as paid ($paid) when its gateway is "$paymentMethod"', async ({ paymentMethod, paid }) => {
    state.order = partlyRefunded(paymentMethod)
    const wrapper = await mountPage(C)

    const label = inlineCopy('app/components/variants/webside/Storefront/Account/OrderDetail.vue').paid
    expect(wrapper.text().includes(label)).toBe(paid)
  })

  it('reads the order once, in the page\'s language', async () => {
    await mountPage(C)

    expect(fetches).toBe(1)
    expect(asked).toEqual({ languageCode: 'el' })
  })

  it('heads the page with the order number', async () => {
    const wrapper = await mountPage(C)

    expect(wrapper.get('h1').text()).toContain('#3')
  })

  it('names each line as it was sold, not by the product it points at today', async () => {
    const line = makeOrderItem({ id: 5, productName: 'Αρχική ονομασία' })
    line.product.translations = { el: { name: 'Νέα ονομασία' }, en: { name: 'New name' } } as typeof line.product.translations
    state.order = makeOrder({ id: 3, items: [line] })

    const text = (await mountPage(C)).text()

    expect(text).toContain('Αρχική ονομασία')
    expect(text).not.toContain('Νέα ονομασία')
  })

  it.each([{ cart: true, offered: true }, { cart: false, offered: false }])('offers "Buy again": $offered when the cart is $cart', async ({ cart, offered }) => {
    setTenantFeatures({ cart })
    const wrapper = await mountPage(C)

    expect(button(wrapper, reorderLabel()) !== undefined).toBe(offered)
  })

  it('says the order is still being checked when its read got no answer, and nothing of the kind when there is none', async () => {
    const stillChecking = componentTexts(stillCheckingSource, 'StillChecking.vue')
    registerEndpoint('/api/orders/3', () => {
      throw createError({ statusCode: 504 })
    })
    const wrapper = await mountPage(C)

    expect(wrapper.get('h1').text()).toBe(stillChecking.t('title'))
    expect(wrapper.get('a[href="/account/orders/3"]').text()).toBe(stillChecking.t('again'))

    clearNuxtData('order3')
    registerEndpoint('/api/orders/3', () => {
      throw createError({ statusCode: 404 })
    })
    expect((await mountPage(C)).text()).not.toContain(stillChecking.t('title'))
  })

  describe('an online order waiting for its payment', () => {
    const payNow = componentTexts(payNowSource, 'PayNow.vue').t('pay')
    const staleTexts = () => defaultOnly
      ? componentTexts(orderDetailSource, 'OrderDetail.vue')
      : componentTexts(websideOrderDetailSource, 'OrderDetail.vue')
    // The page's own "still due" line, for the 25€ the order owes.
    const stillDue = () => {
      const amount = useNuxtApp().$i18n.n(25, 'currency')
      return defaultOnly
        ? componentTexts(orderDetailSource, 'OrderDetail.vue').t('alert.payment_pending_description', { amount })
        : componentTexts(websideOrderDetailSource, 'OrderDetail.vue').t('payment_pending_desc', { amount })
    }
    const waiting = (overrides: Partial<OrderDetail> = {}) => makeOrder({
      id: 3,
      amountDue: 25,
      isOnlinePayment: true,
      isCollectedOnDelivery: false,
      pricingBreakdown: { remainingAmount: 25 },
      paymentHoldExpiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      ...overrides,
    })

    it('offers to pay it, in place of the bare "still due" alert', async () => {
      state.order = waiting()

      const wrapper = await mountPage(C)

      expect(button(wrapper, payNow)).toBeTruthy()
      expect(wrapper.text()).not.toContain(stillDue())
    })

    it('keeps the "still due" alert, with no button, while the store reviews a charge', async () => {
      state.order = waiting({ paymentAwaitsReview: true })

      const wrapper = await mountPage(C)

      expect(button(wrapper, payNow)).toBeUndefined()
      expect(wrapper.text()).toContain(stillDue())
    })

    it('reads the order again when Django says its time ran out', async () => {
      state.order = waiting()
      api.routes({ '/api/orders/3/create-checkout-session': failWith(400, { detail: 'Django', code: 'payment_window_expired' }) })
      const wrapper = await mountPage(C)

      await button(wrapper, payNow)!.trigger('click')
      await flushPromises()

      expect(fetches).toBe(2)
      expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('errors.codes.payment_window_expired'))
    })

    it('keeps the order on the page when reading it again fails', async () => {
      state.order = waiting()
      api.routes({ '/api/orders/3/create-checkout-session': failWith(400, { detail: 'Django', code: 'payment_window_expired' }) })
      const wrapper = await mountPage(C)
      registerEndpoint('/api/orders/3', () => {
        fetches++
        throw createError({ status: 503 })
      })

      await button(wrapper, payNow)!.trigger('click')
      await flushPromises()

      expect(fetches).toBeGreaterThan(1)
      expect(wrapper.get('h1').text()).toContain('#3')
      expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('errors.codes.payment_window_expired'))
      expect(wrapper.text()).toContain(staleTexts().t('stale.title'))

      // Trying again reads it, and a read that works ends the notice.
      registerEndpoint('/api/orders/3', () => {
        fetches++
        return makeOrder({ id: 3, status: 'CANCELED', isCanceled: true, canBeCanceled: false })
      })
      await button(wrapper, staleTexts().t('stale.retry'))!.trigger('click')

      await vi.waitFor(() => expect(wrapper.text()).not.toContain(staleTexts().t('stale.title')))
      // The page draws the order the retry read: canceled, nothing to pay or cancel.
      expect(wrapper.text()).toContain(staleTexts().t(defaultOnly ? 'alert.canceled' : 'order_cancelled'))
      expect(button(wrapper, payNow)).toBeUndefined()
      expect(button(wrapper, defaultOnly ? staleTexts().t('cancel.cta') : staleTexts().t('cancel_order'))).toBeUndefined()
    })
  })

  it.runIf(!defaultOnly)('buys the order again with the webside page\'s own words and toast icons', async () => {
    const wrapper = await mountPage(C)

    await button(wrapper, reorderLabel())!.trigger('click')

    expect(reorder).toHaveBeenCalledWith(3)
    expect(useReorderMock).toHaveBeenCalledWith({
      t: expect.any(Function),
      icons: { empty: 'i-heroicons-exclamation-triangle', success: 'i-heroicons-shopping-cart' },
    })
  })

  it.runIf(defaultOnly).each([
    { name: 'the order earns points', points: 120, feature: true, shown: true },
    { name: 'the order earns nothing', points: 0, feature: true, shown: false },
    { name: 'the store lacks the loyalty feature, plan flag on', points: 120, feature: false, shown: false },
  ])('says what the order will earn only when it can: $name', async ({ points, feature, shown }) => {
    setTenantFeatures({ loyalty: feature })
    state.order = makeOrder({ id: 3, loyaltyPointsToEarn: points })

    const wrapper = await mountPage(C)

    expect(wrapper.text().includes('Θα κερδίσεις 120 πόντους')).toBe(shown)
  })

  it.runIf(defaultOnly)('heads the page with the order number and when it was placed', async () => {
    state.order = makeOrder({ id: 3, createdAt: '2026-10-01T07:25:00.000Z' })

    const wrapper = await mountPage(C)

    expect(wrapper.get('h1').text()).toBe('Παραγγελία #3')
    expect(wrapper.findAll('header time').map(time => time.attributes('datetime'))).toEqual(['2026-10-01T07:25:00.000Z', '2026-10-01T07:25:00.000Z'])
  })

  it.runIf(defaultOnly)('merges the store\'s steps with the carrier\'s scans, newest first', async () => {
    state.order = makeOrder({
      id: 3,
      orderTimeline: [
        { changeType: 'CREATED', timestamp: '2026-10-01T10:00:00Z', description: '' },
        { changeType: 'PAYMENT', timestamp: '2026-10-01T10:01:00Z', description: 'Viva Wallet' },
      ],
      shipmentProviderCode: 'boxnow',
      boxnowShipment: makeBoxNowShipment({
        events: [makeBoxNowParcelEvent({ eventType: 'in_depot', eventTime: '2026-10-02T08:00:00Z', displayName: 'Θεσσαλονίκη' })],
      }),
    })

    const wrapper = await mountPage(C)

    expect(timelineTitles(wrapper)).toEqual([
      useBoxNowParcelState().presentationFor('in_depot').label,
      'Πληρωμή',
      'Η παραγγελία καταχωρήθηκε',
    ])
  })

  /** What the page says of the parcel, by the words around it and the addresses it links. */
  const parcelOn = (wrapper: VueWrapper) => ({
    links: [...new Set(wrapper.findAll('a').map(link => link.attributes('href')!).filter(href => /tracking\.test|shipment-label/.test(href)))].sort(),
    texts: ['7200123456', '9990001112', 'ACS Καλαμαριά', 'ΣΕ ΔΙΑΚΙΝΗΣΗ', 'Σε μεταφορά', 'Speedex'].filter(text => wrapper.text().includes(text)),
  })
  const followed = (trackingNumber: string, shippingCarrier: string) =>
    ({ trackingNumber, shippingCarrier, hasTracking: true, trackingUrl: `https://tracking.test/${trackingNumber}` })
  const firstParcel = {
    voucherNo: '7200123456',
    labelUrl: '/api/v1/shipping/acs/shipments/7200123456/label.pdf',
    shipmentState: 'in_transit' as const,
    station: makeAcsStation({ name: 'ACS Καλαμαριά' }),
    events: [makeAcsTrackingEvent({ checkpointAction: 'ΣΕ ΔΙΑΚΙΝΗΣΗ', eventTime: '2026-10-02T09:00:00Z' })],
  }

  // Number and link are `trackingDetails`' alone; the shipment speaks only of the parcel the order follows.
  it.each([
    { parcel: 'a live voucher', trackingDetails: followed('7200123456', 'acs'), shipment: {}, links: ['/api/orders/3/shipment-label', 'https://tracking.test/7200123456'], texts: ['7200123456', 'ACS Καλαμαριά', 'ΣΕ ΔΙΑΚΙΝΗΣΗ', 'Σε μεταφορά'] },
    { parcel: 'a canceled voucher', trackingDetails: { trackingNumber: '', shippingCarrier: 'acs', hasTracking: false, trackingUrl: null }, shipment: { voucherNo: null, labelUrl: null, shipmentState: 'canceled' as const }, links: [], texts: ['ACS Καλαμαριά'] },
    { parcel: 'a canceled voucher, sent with another courier', trackingDetails: followed('9990001112', 'Speedex'), shipment: { voucherNo: null, labelUrl: null, shipmentState: 'canceled' as const }, links: ['https://tracking.test/9990001112'], texts: ['9990001112', 'Speedex'] },
    { parcel: 'another parcel in the place of one on its way', trackingDetails: followed('9990001112', 'Speedex'), shipment: {}, links: ['https://tracking.test/9990001112'], texts: ['9990001112', 'Speedex'] },
  ])('tells the truth of $parcel', async ({ trackingDetails, shipment, links, texts }) => {
    state.order = makeOrder({ id: 3, shipmentProviderCode: 'acs', trackingDetails, acsShipment: makeAcsShipment({ ...firstParcel, ...shipment }) })

    const wrapper = await mountPage(C)

    expect(parcelOn(wrapper)).toEqual({ links, texts })
    expect(wrapper.html()).not.toMatch(/acscourier\.net|boxnow\.gr/)
  })

  it.each([
    { given: 'a live parcel', trackingDetails: followed('9812447102', 'boxnow'), shipment: { parcelId: '9812447102', labelUrl: '/label.pdf' }, links: ['/api/orders/3/shipment-label', 'https://tracking.test/9812447102'] },
    { given: 'no number yet', trackingDetails: null, shipment: {}, links: [] },
  ])('names the BOX NOW locker with $given', async ({ trackingDetails, shipment, links }) => {
    state.order = makeOrder({ id: 3, shipmentProviderCode: 'boxnow', trackingDetails, boxnowShipment: makeBoxNowShipment({ ...shipment, locker: makeBoxNowLocker({ name: 'Τσιμισκή 45', addressLine1: 'Τσιμισκή 45', postalCode: '54623' }) }) })

    const wrapper = await mountPage(C)

    expect(wrapper.text()).toContain('BOX NOW')
    expect(wrapper.text()).toContain('Τσιμισκή 45, 54623')
    expect(parcelOn(wrapper).links).toEqual(links)
  })

  it.runIf(defaultOnly)('opens the timeline with the estimated delivery while the order is on its way', async () => {
    state.order = makeOrder({
      id: 3,
      status: 'SHIPPED',
      trackingDetails: { estimatedDelivery: '2026-10-08' },
      orderTimeline: [{ changeType: 'CREATED', timestamp: '2026-10-01T10:00:00Z', description: '' }],
    })

    const wrapper = await mountPage(C)

    const first = wrapper.findAll('section ol').at(-1)!.findAll('li')[0]!
    expect(first.get('p').text()).toBe('Εκτιμώμενη παράδοση')
    expect(first.get('time').attributes('datetime')).toBe('2026-10-08T00:00:00.000Z')
  })

  it.runIf(defaultOnly)('names the pickup, not the delivery, when the parcel goes to a locker', async () => {
    state.order = makeOrder({
      id: 3,
      status: 'SHIPPED',
      trackingDetails: { estimatedDelivery: '2026-10-08' },
      shipmentProviderCode: 'boxnow',
      boxnowShipment: makeBoxNowShipment({ locker: makeBoxNowLocker() }),
    })

    const wrapper = await mountPage(C)

    expect(timelineTitles(wrapper)[0]).toBe('Εκτιμώμενη ετοιμότητα για παραλαβή')
  })

  it.runIf(defaultOnly).each(['DELIVERED', 'CANCELED'] as const)('shows no estimate once the order is %s', async (status) => {
    state.order = makeOrder({ id: 3, status, trackingDetails: { estimatedDelivery: '2026-10-08' } })

    const wrapper = await mountPage(C)

    expect(wrapper.text()).not.toContain('Εκτιμώμενη')
  })

  it.runIf(defaultOnly)('shows the delivery address, and no tracking, before anything has shipped', async () => {
    const wrapper = await mountPage(C)

    expect(wrapper.text()).toContain('Διεύθυνση αποστολής')
    expect(wrapper.text()).toContain('Ερμού 12, 10563 Αθήνα')
    expect(wrapper.text()).not.toContain('Παρακολούθηση')
  })

  // storefront #767: the words are the courier's; Django's `fullAddress` holds them.
  it('leaves out of the address the words of a street without a number', async () => {
    state.order = makeOrder({ id: 3, street: 'Πλατεία Χωριού', streetNumber: NO_STREET_NUMBER, addressLine2: '', zipcode: '10563', city: 'Αθήνα', fullAddress: `Πλατεία Χωριού ${NO_STREET_NUMBER}, 10563 Αθήνα` })

    const wrapper = await mountPage(C)
    for (const closed of wrapper.findAll('button[aria-expanded="false"]')) await closed.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Πλατεία Χωριού, 10563 Αθήνα')
    expect(wrapper.text()).not.toContain(NO_STREET_NUMBER)
  })

  it.runIf(defaultOnly)('lists the items and adds the totals up the order\'s way', async () => {
    state.order = makeOrder({
      id: 3,
      items: [makeOrderItem({ id: 1, quantity: 2, totalPrice: 43.16 })],
      isPaid: true,
      paymentStatus: 'COMPLETED',
      pricingBreakdown: { itemsSubtotal: 112.56, discount: 10, loyaltyDiscount: 4.9, giftCardAmount: 20, shippingCost: 0, grandTotal: 77.66 },
    })
    const { n } = useNuxtApp().$i18n

    const wrapper = await mountPage(C)
    const totals = wrapper.findAll('dl > div').map(row => [row.get('dt').text(), row.get('dd').text()])

    expect(wrapper.text()).toContain('Ποσ. 2')
    expect(totals).toEqual([
      ['Υποσύνολο', n(112.56, 'currency')],
      ['Εκπτώσεις', `−${n(14.9, 'currency')}`],
      // A gift card pays part of the order: its own line, not a discount.
      ['Δωροκάρτα', `−${n(20, 'currency')}`],
      ['Μεταφορικά', 'Δωρεάν'],
      ['Πληρώθηκαν', n(77.66, 'currency')],
    ])
  })

  it.runIf(defaultOnly)('cancels only after the shopper confirms, then shows the order as it now is', async () => {
    const wrapper = await mountPage(C)

    await button(wrapper, 'Ακύρωση παραγγελίας')!.trigger('click')
    await flushPromises()
    expect(cancelOrder).not.toHaveBeenCalled()

    const confirm = [...document.body.querySelectorAll('button')].find(control => control.textContent?.trim() === 'Ναι, ακύρωσέ τη')!
    confirm.click()
    await flushPromises()

    expect(cancelOrder).toHaveBeenCalledWith(3)
    expect(fetches).toBe(2)
  })

  it.runIf(defaultOnly)('says the parcel is with the courier when Django refuses the cancel for that', async () => {
    cancelOrder.mockRejectedValueOnce(Object.assign(new Error('Bad Request'), {
      status: 400,
      data: { detail: 'refused', error: { type: 'parcel_with_courier' } },
    }))
    const wrapper = await mountPage(C)

    await button(wrapper, 'Ακύρωση παραγγελίας')!.trigger('click')
    await flushPromises()
    const confirm = [...document.body.querySelectorAll('button')].find(control => control.textContent?.trim() === 'Ναι, ακύρωσέ τη')!
    confirm.click()
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      color: 'error',
      description: expect.stringContaining('εταιρεία μεταφορών'),
    }))
  })

  it.runIf(defaultOnly).each([
    {
      name: 'the courier gives no answer',
      status: 503,
      data: { detail: 'unreachable', error: { type: 'courier_unreachable' } },
      says: 'σε λίγα λεπτά',
    },
    { name: 'anything else fails', status: 500, data: undefined, says: 'Κάτι πήγε στραβά' },
  ])('asks to try again, and keeps the order as it was, when $name', async ({ status, data, says }) => {
    cancelOrder.mockRejectedValueOnce(Object.assign(new Error('failed'), { status, data }))
    const wrapper = await mountPage(C)

    await button(wrapper, 'Ακύρωση παραγγελίας')!.trigger('click')
    await flushPromises()
    const confirm = [...document.body.querySelectorAll('button')].find(control => control.textContent?.trim() === 'Ναι, ακύρωσέ τη')!
    confirm.click()
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      color: 'error',
      description: expect.stringContaining(says),
    }))
    expect(fetches).toBe(1)
  })

  it.runIf(defaultOnly)('offers no cancel once the order cannot be canceled', async () => {
    state.order = makeOrder({ id: 3, canBeCanceled: false })

    expect(button(await mountPage(C), 'Ακύρωση παραγγελίας')).toBeUndefined()
  })

  it.runIf(defaultOnly)('says a canceled order was canceled, and why', async () => {
    state.order = makeOrder({ id: 3, status: 'CANCELED', canBeCanceled: false, cancellation: { reason: 'Εκτός αποθέματος' } })

    const wrapper = await mountPage(C)

    expect(wrapper.text()).toContain('Η παραγγελία ακυρώθηκε')
    expect(wrapper.text()).toContain('Εκτός αποθέματος')
  })

  /** A tab as `window.open` hands it back, with what the page does to it recorded. */
  function fakeTab() {
    return { opener: {} as unknown, location: { href: '' }, close: vi.fn() }
  }

  it.runIf(defaultOnly)('opens the invoice tab on the click itself, then points it at the signed link', async () => {
    state.order = makeOrder({ id: 3, hasInvoice: true })
    api.routes({ '/api/orders/3/invoice': { downloadUrl: 'https://cdn.example/invoice.pdf' } })
    const tab = fakeTab()
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)

    const wrapper = await mountPage(C)
    await button(wrapper, 'Απόδειξη')!.trigger('click')
    // Opened before the request answers: Safari blocks a tab opened later.
    expect(open).toHaveBeenCalledWith('', '_blank')
    await flushPromises()

    expect(tab.opener).toBeNull()
    expect(tab.location.href).toBe('https://cdn.example/invoice.pdf')
  })

  it.runIf(defaultOnly)('closes the invoice tab again when there is no invoice to show', async () => {
    state.order = makeOrder({ id: 3, hasInvoice: true })
    api.routes({ '/api/orders/3/invoice': {} })
    const tab = fakeTab()
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)

    const wrapper = await mountPage(C)
    await button(wrapper, 'Απόδειξη')!.trigger('click')
    await flushPromises()

    expect(tab.close).toHaveBeenCalled()
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
  })

  it.runIf(defaultOnly)('says the reason Django gives when the invoice cannot be had, and closes the tab', async () => {
    state.order = makeOrder({ id: 3, hasInvoice: true })
    api.routes({ '/api/orders/3/invoice': failWith(409, { detail: 'Το παραστατικό εκδίδεται ακόμη.' }) })
    const tab = fakeTab()
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)

    const wrapper = await mountPage(C)
    await button(wrapper, 'Απόδειξη')!.trigger('click')
    await flushPromises()

    expect(tab.close).toHaveBeenCalled()
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      color: 'error',
      description: expect.stringContaining('Το παραστατικό εκδίδεται ακόμη.'),
    }))
  })

  it.runIf(defaultOnly)('offers no invoice before one exists', async () => {
    expect(button(await mountPage(C), 'Απόδειξη')).toBeUndefined()
  })

  it.runIf(defaultOnly)('buys the order again', async () => {
    const wrapper = await mountPage(C)

    await button(wrapper, 'Αγόρασέ τα ξανά')!.trigger('click')

    expect(reorder).toHaveBeenCalledWith(3)
  })
})
