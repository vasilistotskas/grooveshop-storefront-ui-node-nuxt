import type { BadgeProps } from '@nuxt/ui'

/** What a courier reported of the parcel, in the words of the page. */
export interface ParcelScan {
  key: string
  date: string
  title: string
  description: string
  icon: string
}

/** What travels to the shopper, as every design shows it (`Order/Parcel`). */
export interface OrderParcel {
  carrier: string
  number: string | null
  /** The courier's page about it. */
  url: string | null
  labelUrl: string | null
  state: { label: string, color: BadgeProps['color'], icon: string } | null
  lastUpdate: string | null
  /** The locker or station it is collected from. */
  point: { name: string, address: string } | null
  scans: ParcelScan[]
}

/**
 * The parcel an order follows, whichever courier has it.
 *
 * Its number and link are `trackingDetails`' alone: Django names there the
 * parcel that travels, and none for a canceled voucher. A shipment of ACS or
 * BOX NOW stays on the order when staff sent another parcel in its place, by
 * the same courier or not, and goes on reporting on the first one
 * (`docs/order/replaced-parcel.md` in the Django repository). So its state,
 * scans and label are the parcel's only while the order follows it: under the
 * shipment's own number, or while there is no number yet. Its locker or station
 * is where the parcel goes for as long as that courier has it.
 */
export function useOrderParcel(order: MaybeRefOrGetter<OrderDetail | null | undefined>) {
  const { $i18n } = useNuxtApp()
  const acsState = useAcsShipmentState()
  const boxNowState = useBoxNowParcelState()

  const pointOf = (point: Pick<AcsStation, 'name' | 'addressLine1' | 'postalCode'> | null) =>
    point && { name: point.name, address: [point.addressLine1, point.postalCode].filter(Boolean).join(', ') }

  const shipmentsOf = ({ boxnowShipment, acsShipment }: OrderDetail) => [
    ...(boxnowShipment
      ? [{
          code: 'boxnow',
          number: boxnowShipment.parcelId,
          canceled: boxnowShipment.parcelState === 'canceled',
          state: boxNowState.presentationFor(boxnowShipment.parcelState),
          hasLabel: Boolean(boxnowShipment.labelUrl),
          lastUpdate: boxnowShipment.lastEventAt,
          point: pointOf(boxnowShipment.locker),
          scans: boxnowShipment.events.map((event): ParcelScan => {
            const { label, icon } = boxNowState.presentationFor(event.eventType)
            return { key: `boxnow-${event.id}`, date: event.eventTime, title: label, description: event.displayName || event.postalCode || '', icon }
          }),
        }]
      : []),
    ...(acsShipment
      ? [{
          code: 'acs',
          number: acsShipment.voucherNo,
          canceled: acsShipment.shipmentState === 'canceled',
          state: acsState.presentationFor(acsShipment.shipmentState),
          hasLabel: Boolean(acsShipment.labelUrl),
          lastUpdate: acsShipment.lastEventAt,
          point: pointOf(acsShipment.station),
          scans: acsShipment.events.map((event): ParcelScan =>
            ({ key: `acs-${event.id}`, date: event.eventTime, title: event.checkpointAction, description: event.checkpointLocation || event.notes || '', icon: 'i-lucide-truck' })),
        }]
      : []),
  ]

  /** The courier the parcel goes with, by its code (staff write one of ours in any case) or as staff wrote it. */
  const courierOf = ({ trackingDetails, shipmentProviderCode }: OrderDetail) =>
    (trackingDetails?.trackingNumber ? trackingDetails.shippingCarrier : shipmentProviderCode) ?? ''

  /** The courier's name; empty while the order names none. */
  const carrier = computed(() => {
    const value = toValue(order)
    if (!value) return ''
    const courier = courierOf(value)
    const name = `tracking.${courier.toLowerCase()}.name`
    return courier && $i18n.te(name) ? $i18n.t(name) : courier
  })

  /** `null` while there is nothing to say of a parcel. */
  const parcel = computed<OrderParcel | null>(() => {
    const value = toValue(order)
    if (!value) return null
    const number = value.trackingDetails?.trackingNumber || null
    const code = courierOf(value).toLowerCase()
    const shipments = shipmentsOf(value)
    const followed = shipments.find(shipment => !shipment.canceled && (number ? shipment.number === number : shipment.code === code))
    const point = shipments.find(shipment => shipment.code === code)?.point ?? null
    if (!number && !followed && !point) return null
    return {
      carrier: carrier.value,
      number,
      url: value.trackingDetails?.trackingUrl ?? null,
      labelUrl: followed?.hasLabel ? `/api/orders/${value.id}/shipment-label` : null,
      state: followed?.state ?? null,
      lastUpdate: followed?.lastUpdate ?? null,
      point,
      scans: followed?.scans ?? [],
    }
  })

  return { carrier, parcel }
}
