import { describe, expect, it } from 'vitest'
import { makeAcsShipment, makeAcsStation, makeAcsTrackingEvent } from '~~/test/fixtures/acs'
import { makeBoxNowLocker, makeBoxNowParcelEvent, makeBoxNowShipment } from '~~/test/fixtures/boxnow'
import { makeOrder } from '~~/test/fixtures/order'
import type { OrderDetail } from '~~/shared/openapi/types.gen'

/**
 * What travels under an order's number, in the cases Django answers
 * (`docs/order/shipping.md` and `replaced-parcel.md` there): **A** is the parcel
 * of the order's shipment, **B** another one staff sent in its place.
 */
const A = '7200123456'
const B = '9990001112'
const LABEL = '/api/orders/3/shipment-label'
const acsPage = (number: string) => `https://webapp.acscourier.net/track-shipment/${number}`
const station = makeAcsStation({ name: 'ACS Καλαμαριά', addressLine1: 'Κομνηνών 12', postalCode: '55131' })
const POINT = { name: 'ACS Καλαμαριά', address: 'Κομνηνών 12, 55131' }
const events = [makeAcsTrackingEvent({ id: 5 })]
/** The shipment of A, with its label, a scan and a station. */
const shipmentOfA = (overrides: Parameters<typeof makeAcsShipment>[0] = {}) =>
  makeAcsShipment({ voucherNo: A, shipmentState: 'in_transit', labelUrl: '/api/v1/shipping/acs/label.pdf', station, events, ...overrides })
const tracked = (trackingNumber: string, shippingCarrier: string, trackingUrl: string | null) =>
  ({ trackingNumber, shippingCarrier, trackingUrl, hasTracking: true, estimatedDelivery: null })
const NOTHING = { trackingNumber: '', shippingCarrier: 'acs', trackingUrl: null, hasTracking: false, estimatedDelivery: null }

const parcelOf = (order: Partial<OrderDetail>) => {
  const { carrier, parcel } = useOrderParcel(makeOrder({ id: 3, shipmentProviderCode: 'acs', ...order }))
  const value = parcel.value
  return { carrier: carrier.value, parcel: value && { number: value.number, url: value.url, labelUrl: value.labelUrl, state: value.state?.label ?? null, point: value.point, scans: value.scans.map(scan => scan.key) } }
}
/** The words of a state, by its key in the texts. */
const t = (key: string) => useNuxtApp().$i18n.t(key)
const ON_ITS_WAY = 'tracking.acs.state.in_transit'
/** An order with no number, its shipment as Django leaves it when the store delivers the order itself. */
const unbooked = (status: OrderDetail['status'], at: typeof station | null): Partial<OrderDetail> =>
  ({ status, trackingDetails: NOTHING, acsShipment: makeAcsShipment({ shipmentState: 'pending_creation', station: at }) })
const atStation = { number: null, url: null, labelUrl: null, state: null, point: POINT, scans: [] }

describe('useOrderParcel', () => {
  it.each<[string, Partial<OrderDetail>, ReturnType<typeof parcelOf>]>([
    ['a live voucher', { trackingDetails: tracked(A, 'acs', acsPage(A)), acsShipment: shipmentOfA() },
      { carrier: 'ACS', parcel: { number: A, url: acsPage(A), labelUrl: LABEL, state: ON_ITS_WAY, point: POINT, scans: ['acs-5'] } }],
    ['no number yet', { trackingDetails: NOTHING, acsShipment: makeAcsShipment({ station }) },
      { carrier: 'ACS', parcel: { number: null, url: null, labelUrl: null, state: 'tracking.acs.state.new', point: POINT, scans: [] } }],
    ['not booked yet, and the order not sent', unbooked('PENDING', null),
      { carrier: 'ACS', parcel: { number: null, url: null, labelUrl: null, state: 'tracking.acs.state.pending_creation', point: null, scans: [] } }],
    ['shipped with no number, to an address', unbooked('SHIPPED', null), { carrier: 'ACS', parcel: null }],
    ['shipped with no number, to a station', unbooked('SHIPPED', station), { carrier: 'ACS', parcel: atStation }],
    ['delivered with no number, to an address', unbooked('DELIVERED', null), { carrier: 'ACS', parcel: null }],
    ['delivered with no number, to a station', unbooked('DELIVERED', station), { carrier: 'ACS', parcel: atStation }],
    ['a canceled voucher and no other number', { trackingDetails: NOTHING, acsShipment: shipmentOfA({ voucherNo: null, labelUrl: null, shipmentState: 'canceled' }) },
      { carrier: 'ACS', parcel: { number: null, url: null, labelUrl: null, state: null, point: POINT, scans: [] } }],
    ['the same, to an address: nothing travels', { trackingDetails: NOTHING, acsShipment: shipmentOfA({ voucherNo: null, labelUrl: null, shipmentState: 'canceled', station: null }) },
      { carrier: 'ACS', parcel: null }],
    ['a canceled voucher sent with another courier', { trackingDetails: tracked(B, 'Speedex', 'https://speedex.test/B'), acsShipment: shipmentOfA({ voucherNo: null, labelUrl: null, shipmentState: 'canceled' }) },
      { carrier: 'Speedex', parcel: { number: B, url: 'https://speedex.test/B', labelUrl: null, state: null, point: null, scans: [] } }],
    ['shipped by hand before a voucher came', { trackingDetails: tracked(B, 'Speedex', null), acsShipment: makeAcsShipment({ station }) },
      { carrier: 'Speedex', parcel: { number: B, url: null, labelUrl: null, state: null, point: null, scans: [] } }],
    ['a parcel past canceling, lost, with another in its place', { trackingDetails: tracked(B, 'Speedex', 'https://speedex.test/B'), acsShipment: shipmentOfA({ shipmentState: 'lost' }) },
      { carrier: 'Speedex', parcel: { number: B, url: 'https://speedex.test/B', labelUrl: null, state: null, point: null, scans: [] } }],
    ['another in its place by the same courier, as staff wrote its name', { trackingDetails: tracked(B, 'ACS', acsPage(B)), acsShipment: shipmentOfA({ shipmentState: 'lost' }) },
      { carrier: 'ACS', parcel: { number: B, url: acsPage(B), labelUrl: null, state: null, point: POINT, scans: [] } }],
    ['a courier of neither kind, and no shipment', { shipmentProviderCode: null, trackingDetails: tracked(B, 'Γενική', null) },
      { carrier: 'Γενική', parcel: { number: B, url: null, labelUrl: null, state: null, point: null, scans: [] } }],
    // The provider's code is ours and no courier's name: a store that delivers itself has one on every order.
    ['the store\'s own delivery', { shipmentProviderCode: 'flat_rate', trackingDetails: NOTHING }, { carrier: '', parcel: null }],
    ['the store\'s own delivery, sent with a courier', { shipmentProviderCode: 'flat_rate', trackingDetails: tracked(B, 'Speedex', null) },
      { carrier: 'Speedex', parcel: { number: B, url: null, labelUrl: null, state: null, point: null, scans: [] } }],
    ['a number beside no courier', { trackingDetails: tracked(B, '', null) },
      { carrier: '', parcel: { number: B, url: null, labelUrl: null, state: null, point: null, scans: [] } }],
    ['nothing of a parcel', { shipmentProviderCode: null }, { carrier: '', parcel: null }],
  ])('%s', (_case, order, { carrier, parcel }) => {
    expect(parcelOf(order)).toEqual({ carrier, parcel: parcel && { ...parcel, state: parcel.state && t(parcel.state) } })
  })

  const locker = makeBoxNowLocker({ name: 'Τσιμισκή 45', addressLine1: 'Τσιμισκή 45', postalCode: '54623' })
  const boxnowShipment = makeBoxNowShipment({ parcelId: A, parcelState: 'in_depot', labelUrl: '/label.pdf', locker, events: [makeBoxNowParcelEvent({ id: 8, displayName: 'Θεσσαλονίκη' })] })

  it('a live parcel of BOX NOW, its scans in the page\'s words', () => {
    const { parcel } = useOrderParcel(makeOrder({ id: 3, shipmentProviderCode: 'boxnow', trackingDetails: tracked(A, 'boxnow', 'https://boxnow.test/A'), boxnowShipment }))

    expect(parcel.value).toMatchObject({
      carrier: 'BOX NOW',
      number: A,
      url: 'https://boxnow.test/A',
      labelUrl: LABEL,
      state: { label: t('tracking.boxnow.state.in_depot') },
      point: { name: 'Τσιμισκή 45', address: 'Τσιμισκή 45, 54623' },
      scans: [{ key: 'boxnow-8', title: t('tracking.boxnow.state.in_depot'), description: 'Θεσσαλονίκη' }],
    })
  })

  // Row 18 of `replaced-parcel.md`: the second parcel has a shipment of its own. The label Django gives is the first one's.
  it('of two shipments, tells the one the order\'s number is of', () => {
    const order = { trackingDetails: tracked(B, 'acs', acsPage(B)), boxnowShipment, acsShipment: shipmentOfA({ voucherNo: B }) }

    expect(parcelOf({ shipmentProviderCode: 'boxnow', ...order }).parcel).toEqual({ number: B, url: acsPage(B), labelUrl: null, state: t(ON_ITS_WAY), point: POINT, scans: ['acs-5'] })
  })
})
