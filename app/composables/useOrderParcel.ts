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
  /** Its label, which Django gives to the signed-in owner of the order alone. */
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
 * shipment's own number, or while there is no number and the order has not left.
 * A store that delivers an order itself ships it with no number, and the shipment
 * stays as it was. Its locker or station is where the parcel goes for as long as
 * that courier has it.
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

  /**
   * The courier the parcel goes with: beside a number as it was written on the order
   * (staff write one of ours in any case), before that the order's own carrier.
   */
  const courierOf = ({ trackingDetails, shipmentProviderCode }: OrderDetail) => {
    if (!trackingDetails?.trackingNumber) return { written: '', code: shipmentProviderCode ?? '' }
    const written = trackingDetails.shippingCarrier ?? ''
    return { written, code: written.toLowerCase() }
  }

  /** The courier's name: one we know, or what staff wrote. A code we have no name for (the store's own delivery) is none. */
  const carrier = computed(() => {
    const value = toValue(order)
    if (!value) return ''
    const { written, code } = courierOf(value)
    const name = `tracking.${code}.name`
    return $i18n.te(name) ? $i18n.t(name) : written
  })

  /** `null` while there is nothing to say of a parcel. */
  const parcel = computed<OrderParcel | null>(() => {
    const value = toValue(order)
    if (!value) return null
    const number = value.trackingDetails?.trackingNumber || null
    const { code } = courierOf(value)
    const shipments = shipmentsOf(value)
    const followed = shipments.find(shipment => !shipment.canceled && (number
      ? shipment.number === number
      : shipment.code === code && awaitsDispatch(value.status)))
    const point = shipments.find(shipment => shipment.code === code)?.point ?? null
    if (!number && !followed && !point) return null
    return {
      carrier: carrier.value,
      number,
      url: value.trackingDetails?.trackingUrl ?? null,
      // Django gives the label of the order's own carrier, whichever shipment the number is of.
      labelUrl: followed?.hasLabel && followed.code === value.shipmentProviderCode ? `/api/orders/${value.id}/shipment-label` : null,
      state: followed?.state ?? null,
      lastUpdate: followed?.lastUpdate ?? null,
      point,
      scans: followed?.scans ?? [],
    }
  })

  return { carrier, parcel }
}
