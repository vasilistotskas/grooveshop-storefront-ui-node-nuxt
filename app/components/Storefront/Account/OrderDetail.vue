<script lang="ts" setup>
/**
 * One order, as the boards draw it: how far it has come, one timeline
 * of what happened to it — the store's own steps and the carrier's
 * scans, newest first — beside where it is going, then its items and
 * totals, the invoice details and the payment.
 *
 * While the order is on its way the timeline opens with its estimated
 * delivery, the date Django fixed at placement.
 */
const { t, n, locale } = useStoreI18n('components/Storefront/Account/OrderDetail')
const toast = useToast()
const { notify } = useApiError()
const { orderId, order, refresh: refreshOrder, stale, stillChecking } = await useOrderDetail()
const localePath = useLocalePath()

useHead({ title: () => t('title', { id: orderId }) })

const { cancelOrder } = useOrder()
const { reorder, reordering } = useReorder()
// Buying an order again needs a cart: a browse-only store has none.
const cartEnabled = useStoreFeature('cart')
const { getPaymentMethodName } = usePaymentMethod()
const { presentationFor: boxNowPresentation } = useBoxNowParcelState()

const HISTORY_TITLE_KEYS: Record<string, string> = {
  CREATED: 'history.created',
  STATUS: 'history.status',
  PAYMENT: 'history.payment',
  SHIPPING: 'history.shipping',
  REFUND: 'history.refund',
}

// What a typed cancel refusal tells the shopper; one entry per type
// Django can send, so a new one fails the typecheck until it has words.
const CANCEL_REFUSAL_KEYS = {
  parcel_with_courier: 'cancel.error_with_courier',
  courier_unreachable: 'cancel.error_courier_unreachable',
} satisfies Record<OrderCancelErrorType, string>

interface TimelineEntry {
  key: string
  date: string
  title: string
  description: string
}

/**
 * The store's own steps (Django curates them: creation and the status,
 * payment, shipping and refund transitions) and the carrier's scans,
 * merged and newest first.
 */
const timeline = computed<TimelineEntry[]>(() => {
  const value = order.value
  if (!value) return []
  const history = (value.orderTimeline ?? [])
    .filter(entry => Boolean(entry.timestamp))
    .map((entry, index) => {
      const key = entry.changeType ? HISTORY_TITLE_KEYS[entry.changeType] : undefined
      return {
        key: `history-${index}`,
        date: entry.timestamp!,
        title: key ? t(key) : (entry.changeType ?? ''),
        description: entry.description ?? '',
      }
    })
  const boxNow = (value.boxnowShipment?.events ?? []).map((event, index) => ({
    key: `boxnow-${index}`,
    date: event.eventTime,
    title: boxNowPresentation(event.eventType).label,
    description: event.displayName || event.postalCode || '',
  }))
  const acs = (value.acsShipment?.events ?? []).map((event, index) => ({
    key: `acs-${index}`,
    date: event.eventTime,
    title: event.checkpointAction,
    description: event.checkpointLocation || event.notes || '',
  }))
  return [...history, ...boxNow, ...acs]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
})

/** The date Django promised at placement, while the order is still coming. */
const estimatedDelivery = computed(() =>
  awaitsDelivery(order.value?.status) ? order.value?.trackingDetails?.estimatedDelivery : null,
)

/** Where the parcel is going: a locker, a station, or the address. */
const destination = computed(() => {
  const value = order.value
  if (!value) return null
  const locker = value.boxnowShipment?.locker
  if (locker) {
    return {
      kind: 'pickup' as const,
      name: `BOX NOW · ${locker.name}`,
      address: [locker.addressLine1, locker.postalCode].filter(Boolean).join(', '),
    }
  }
  const station = value.acsShipment?.station
  if (station) {
    return {
      kind: 'pickup' as const,
      name: `ACS · ${station.name}`,
      address: [station.addressLine1, station.postalCode].filter(Boolean).join(', '),
    }
  }
  const address = addressLine(value)
  return address
    ? { kind: 'address' as const, name: `${value.firstName} ${value.lastName}`, address }
    : null
})

/** The carrier's own tracking page, and the shipping label where there is one. */
const tracking = computed(() => {
  const value = order.value
  if (!value) return null
  const parcelId = value.boxnowShipment?.parcelId
  if (parcelId) {
    return {
      label: t('track', { carrier: 'BOX NOW' }),
      url: `https://boxnow.gr/en?track=${parcelId}`,
      labelUrl: `/api/orders/${value.id}/shipment-label`,
    }
  }
  const voucher = value.acsShipment?.voucherNo
  if (voucher) {
    return {
      label: t('track', { carrier: 'ACS' }),
      url: `https://webapp.acscourier.net/track-shipment/${voucher}`,
      labelUrl: `/api/orders/${value.id}/shipment-label`,
    }
  }
  const url = value.trackingDetails?.trackingUrl
  return url ? { label: t('track_generic'), url, labelUrl: null } : null
})

const totals = computed(() => {
  const breakdown = order.value?.pricingBreakdown
  if (!breakdown) return []
  const discounts = (breakdown.discount ?? 0) + (breakdown.loyaltyDiscount ?? 0)
  // A gift card pays part of the order: its own line, not a discount.
  const giftCard = breakdown.giftCardAmount ?? 0
  return [
    { key: 'subtotal', label: t('totals.subtotal'), value: n(breakdown.itemsSubtotal ?? 0, 'currency') },
    ...(discounts > 0 ? [{ key: 'discounts', label: t('totals.discounts'), value: `−${n(discounts, 'currency')}` }] : []),
    ...(giftCard > 0 ? [{ key: 'gift_card', label: t('totals.gift_card'), value: `−${n(giftCard, 'currency')}` }] : []),
    {
      key: 'delivery',
      label: t('totals.delivery'),
      value: breakdown.shippingCost ? n(breakdown.shippingCost, 'currency') : t('totals.free'),
    },
    ...(breakdown.paymentMethodFee ? [{ key: 'fee', label: t('totals.payment_fee'), value: n(breakdown.paymentMethodFee, 'currency') }] : []),
  ]
})

const paymentLabel = computed(() =>
  order.value?.payWayKey ? getPaymentMethodName(order.value.payWayKey) : '',
)

// Django answers 0 when the program is off, but the feature gates the
// line here too, like every other loyalty surface.
const loyaltyEnabled = useStoreFeature('loyalty')
const pointsToEarn = computed(() =>
  loyaltyEnabled.value ? (order.value?.loyaltyPointsToEarn ?? 0) : 0,
)

const alert = computed(() => {
  const value = order.value
  if (!value) return null
  if (value.status === 'CANCELED') {
    return {
      color: 'error' as const,
      icon: 'i-lucide-circle-x',
      title: t('alert.canceled'),
      description: value.cancellation?.reason?.trim() || t('alert.canceled_description'),
    }
  }
  // Cash on delivery owes its whole total until the courier collects
  // it: an unpaid remainder is news only for an online payment. One that
  // can still be paid here says so itself, with its button (`OrderPayNow`).
  const remaining = value.pricingBreakdown?.remainingAmount
  if (remaining && remaining > 0 && value.isOnlinePayment && !offersPaymentLink(value)) {
    return {
      color: 'warning' as const,
      icon: 'i-lucide-credit-card',
      title: t('alert.payment_pending'),
      description: t('alert.payment_pending_description', { amount: n(remaining, 'currency') }),
    }
  }
  return null
})

const cancelOpen = ref(false)
const canceling = ref(false)

async function confirmCancel() {
  if (!order.value?.canBeCanceled || canceling.value) return
  canceling.value = true
  try {
    await cancelOrder(order.value.id)
    cancelOpen.value = false
    await refreshOrder()
    toast.add({ title: t('cancel.success'), color: 'success', icon: 'i-lucide-circle-check' })
  }
  catch (error) {
    const status = (error as { status?: number })?.status
    const refusal = (error as { data?: OrderCancelError })?.data?.error?.type
    log.error({ action: 'order:cancel', status, refusal, error })
    // The order moved on since the page loaded (or someone else
    // canceled it): show its real state. A typed refusal is its own
    // reason, with what to do instead: contact the store about a parcel
    // the courier already has, or try again when the courier gave no
    // answer (a 503, so the order is not refetched).
    const moved = status === 409 || status === 400
    notify('order:cancel', error, {
      title: t('cancel.error_title'),
      reason: refusal ? t(CANCEL_REFUSAL_KEYS[refusal]) : undefined,
      fallback: moved ? t('cancel.error_moved') : t('cancel.error_description'),
    })
    if (moved) {
      cancelOpen.value = false
      await refreshOrder()
    }
  }
  finally {
    canceling.value = false
  }
}

const { fetching: fetchingInvoice, open: openOrderInvoice } = useOrderInvoice()

async function openInvoice() {
  if (!order.value?.id) return
  const outcome = await openOrderInvoice(order.value.id)
  if (outcome.kind === 'missing') {
    toast.add({ title: t('invoice.error_title'), description: t('invoice.error_missing'), color: 'error' })
  }
  else if (outcome.kind === 'failed') {
    notify('order:invoice', outcome.error, { title: t('invoice.error_title'), fallback: t('invoice.error_description') })
  }
}

const CARD = 'rounded-[1.25rem] bg-default p-6 ring ring-default'
</script>

<template>
  <div
    v-if="order"
    class="flex flex-col gap-5"
  >
    <AccountPageHeader :title="t('title', { id: order.id })">
      <template #lead>
        <i18n-t keypath="placed">
          <template #date>
            <NuxtTime
              :datetime="order.createdAt"
              :locale="locale"
              day="numeric"
              month="short"
              year="numeric"
            />
          </template>
          <template #time>
            <NuxtTime
              :datetime="order.createdAt"
              :locale="locale"
              hour="2-digit"
              minute="2-digit"
            />
          </template>
        </i18n-t>
      </template>
      <template #actions>
        <UButton
          v-if="order.hasInvoice"
          :label="t('invoice.cta')"
          :loading="fetchingInvoice"
          icon="i-lucide-download"
          color="neutral"
          variant="outline"
          size="sm"
          @click="openInvoice"
        />
        <OrderSpecimenButton
          v-if="order.hasSpecimenReceipt"
          :order-id="order.id"
          variant="ghost"
        />
        <UButton
          v-if="cartEnabled"
          :label="t('reorder.cta')"
          :loading="reordering === order.id"
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="outline"
          size="sm"
          @click="() => reorder(order!.id)"
        />
        <UButton
          v-if="order.canBeCanceled"
          :label="t('cancel.cta')"
          color="error"
          variant="ghost"
          size="sm"
          @click="() => { cancelOpen = true }"
        />
      </template>
    </AccountPageHeader>

    <UAlert
      v-if="alert"
      :color="alert.color"
      :icon="alert.icon"
      :title="alert.title"
      :description="alert.description"
      variant="subtle"
    />

    <!-- A read that failed leaves the order as it was: say so, since a
         change just made (a cancel) is not on the page yet. -->
    <UAlert
      v-if="stale"
      color="warning"
      variant="subtle"
      icon="i-lucide-refresh-cw"
      role="status"
      :title="t('stale.title')"
      :description="t('stale.description')"
    >
      <template #actions>
        <UButton
          :label="t('stale.retry')"
          color="neutral"
          variant="outline"
          size="sm"
          @click="() => { refreshOrder() }"
        />
      </template>
    </UAlert>

    <OrderPayNow
      :order="order"
      @closed="() => { refreshOrder() }"
    />

    <OrderWithdrawal :order="order" />

    <section
      :aria-label="t('progress')"
      class="flex flex-col gap-6"
      :class="CARD"
    >
      <OrderProgress
        :status="order.status"
        labels
      />
      <div
        class="
          grid gap-6
          lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]
        "
      >
        <ol
          v-if="timeline.length || estimatedDelivery"
          class="flex flex-col gap-5"
        >
          <!-- Not happened yet: a hollow dot, the way the board draws the
               step to come. A calendar date, so UTC keeps it on its day. -->
          <li
            v-if="estimatedDelivery"
            class="relative flex gap-3"
          >
            <span
              class="mt-1.5 size-2.5 shrink-0 rounded-full ring-1 ring-accented"
              aria-hidden="true"
            />
            <p class="min-w-0 flex-1 font-semibold text-highlighted">
              {{ t(destination?.kind === 'pickup' ? 'estimated_pickup' : 'estimated_delivery') }}
            </p>
            <NuxtTime
              :datetime="estimatedDelivery"
              :locale="locale"
              time-zone="UTC"
              weekday="short"
              day="numeric"
              month="short"
              class="shrink-0 font-mono text-xs text-toned"
            />
          </li>
          <li
            v-for="entry in timeline"
            :key="entry.key"
            class="relative flex gap-3"
          >
            <span
              class="mt-1.5 size-2.5 shrink-0 rounded-full bg-secondary"
              aria-hidden="true"
            />
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
              <p class="font-semibold text-highlighted">
                {{ entry.title }}
              </p>
              <p
                v-if="entry.description"
                class="text-sm text-toned"
              >
                {{ entry.description }}
              </p>
            </div>
            <NuxtTime
              :datetime="entry.date"
              :locale="locale"
              day="numeric"
              month="short"
              hour="2-digit"
              minute="2-digit"
              class="shrink-0 font-mono text-xs text-toned"
            />
          </li>
        </ol>
        <div
          v-if="destination || tracking"
          class="flex flex-col items-start gap-3"
        >
          <div
            v-if="destination"
            class="
              flex w-full flex-col gap-1 rounded-[0.875rem] bg-elevated p-4
            "
          >
            <p
              class="
                text-xs font-semibold tracking-[0.08em] text-toned uppercase
              "
            >
              {{ t(destination.kind === 'pickup' ? 'pickup_point' : 'delivery_address') }}
            </p>
            <p class="font-semibold text-highlighted">
              {{ destination.name }}
            </p>
            <p class="text-sm text-toned">
              {{ destination.address }}
            </p>
          </div>
          <div
            v-if="tracking"
            class="flex flex-wrap gap-2"
          >
            <UButton
              :label="tracking.label"
              :to="tracking.url"
              target="_blank"
              rel="noopener noreferrer"
              icon="i-lucide-truck"
              color="neutral"
              variant="outline"
              size="sm"
            />
            <UButton
              v-if="tracking.labelUrl"
              :label="t('shipping_label')"
              :to="tracking.labelUrl"
              target="_blank"
              icon="i-lucide-download"
              color="neutral"
              variant="ghost"
              size="sm"
            />
          </div>
        </div>
      </div>
    </section>

    <section
      aria-labelledby="order-items-title"
      class="flex flex-col gap-4"
      :class="CARD"
    >
      <h2
        id="order-items-title"
        class="font-semibold text-highlighted"
      >
        {{ t('items') }}
      </h2>
      <ul class="flex flex-col divide-y divide-default">
        <li
          v-for="item in order.items"
          :key="item.id"
          class="
            flex items-center gap-4 py-3
            first:pt-0
          "
        >
          <span
            class="
              size-14 shrink-0 overflow-hidden rounded-[0.875rem] bg-elevated
            "
          >
            <ImgWithFallback
              :src="item.product.mainImagePath"
              alt=""
              :width="112"
              :height="112"
              fit="cover"
              loading="lazy"
              class="size-full object-cover"
            />
          </span>
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <p class="font-medium text-highlighted">
              {{ item.productName }}
            </p>
            <p class="text-sm text-toned">
              {{ t('quantity', { quantity: item.quantity ?? 0 }) }}
            </p>
          </div>
          <p class="font-mono font-semibold text-highlighted">
            {{ n(item.totalPrice, 'currency') }}
          </p>
        </li>
      </ul>
      <dl class="flex flex-col gap-2 border-t border-default pt-4">
        <div
          v-for="row in totals"
          :key="row.key"
          class="flex justify-between gap-4"
        >
          <dt class="text-toned">
            {{ row.label }}
          </dt>
          <dd class="font-mono text-highlighted">
            {{ row.value }}
          </dd>
        </div>
        <div class="flex justify-between gap-4 pt-1">
          <dt class="font-semibold text-highlighted">
            {{ isOrderPaid(order) ? t('totals.paid') : t('totals.total') }}
          </dt>
          <dd class="font-mono font-bold text-highlighted">
            {{ n(order.pricingBreakdown?.grandTotal ?? order.amountDue, 'currency') }}
          </dd>
        </div>
      </dl>
      <p
        v-if="pointsToEarn > 0"
        class="flex items-center gap-2 text-sm text-toned"
      >
        <UIcon
          name="i-lucide-star"
          class="size-4"
        />
        {{ t('points_to_earn', { points: n(pointsToEarn) }, pointsToEarn) }}
      </p>
    </section>

    <div
      class="
        grid gap-5
        sm:grid-cols-2
      "
    >
      <section
        v-if="order.documentType === 'INVOICE'"
        class="flex flex-col gap-2"
        :class="CARD"
      >
        <h2 class="text-xs font-semibold tracking-[0.08em] text-toned uppercase">
          {{ t('invoice.details') }}
        </h2>
        <p class="text-highlighted">
          {{ order.billingCompanyName }}
        </p>
        <p class="text-sm text-toned">
          {{ t('invoice.vat', { vat: order.billingVatId, office: order.billingTaxOffice }) }}
        </p>
        <p class="text-sm text-toned">
          {{ joinStreetNumber(order.billingStreet, order.billingStreetNumber) }}, {{ order.billingZipcode }} {{ order.billingCity }}
        </p>
      </section>
      <section
        class="flex flex-col items-start gap-2"
        :class="CARD"
      >
        <h2 class="text-xs font-semibold tracking-[0.08em] text-toned uppercase">
          {{ t('payment') }}
        </h2>
        <p
          v-if="paymentLabel"
          class="text-highlighted"
        >
          {{ paymentLabel }}
        </p>
        <UBadge
          v-if="order.paymentStatusDisplay"
          :label="order.paymentStatusDisplay"
          :color="isOrderPaid(order) ? 'success' : 'warning'"
          variant="soft"
        />
      </section>
      <section
        v-if="order.customerNotes"
        class="
          flex flex-col gap-2
          sm:col-span-2
        "
        :class="CARD"
      >
        <h2 class="text-xs font-semibold tracking-[0.08em] text-toned uppercase">
          {{ t('notes') }}
        </h2>
        <p class="whitespace-pre-line text-highlighted">
          {{ order.customerNotes }}
        </p>
      </section>
    </div>

    <UModal
      v-model:open="cancelOpen"
      :title="t('cancel.confirm_title', { id: order.id })"
      :ui="{ ...DIALOG_UI,
             content: `
               ${DIALOG_UI.content}
               max-w-110
             ` }"
    >
      <template #body>
        <p class="text-toned">
          {{ t('cancel.confirm_body') }}
        </p>
      </template>
      <template #footer>
        <UButton
          :label="t('cancel.keep')"
          color="neutral"
          variant="outline"
          @click="() => { cancelOpen = false }"
        />
        <UButton
          :label="t('cancel.confirm')"
          :loading="canceling"
          color="error"
          @click="confirmCancel"
        />
      </template>
    </UModal>
  </div>
  <CheckoutStillChecking
    v-else-if="stillChecking"
    :again="localePath({ name: 'account-orders-id', params: { id: String(orderId) } })"
  />
</template>

<i18n lang="yaml">
el:
  title: "Παραγγελία #{id}"
  placed: Καταχωρήθηκε {date} στις {time}
  progress: Πορεία της παραγγελίας
  stale:
    title: Η παραγγελία δεν ανανεώθηκε
    description: Βλέπεις την παραγγελία όπως ήταν πριν. Δοκίμασε ξανά για να δεις πού βρίσκεται τώρα.
    retry: Δοκίμασε ξανά
  history:
    created: Η παραγγελία καταχωρήθηκε
    status: Αλλαγή κατάστασης
    payment: Πληρωμή
    shipping: Αποστολή
    refund: Επιστροφή χρημάτων
  pickup_point: Σημείο παραλαβής
  estimated_delivery: Εκτιμώμενη παράδοση
  estimated_pickup: Εκτιμώμενη ετοιμότητα για παραλαβή
  delivery_address: Διεύθυνση αποστολής
  track: Παρακολούθηση στο {carrier}
  track_generic: Παρακολούθηση αποστολής
  shipping_label: Ετικέτα αποστολής
  items: Προϊόντα
  quantity: "Ποσ. {quantity}"
  points_to_earn: "Θα κερδίσεις {points} πόντο | Θα κερδίσεις {points} πόντους"
  totals:
    subtotal: Υποσύνολο
    discounts: Εκπτώσεις
    gift_card: Δωροκάρτα
    delivery: Μεταφορικά
    free: Δωρεάν
    payment_fee: Χρέωση τρόπου πληρωμής
    total: Σύνολο
    paid: Πληρώθηκαν
  payment: Πληρωμή
  notes: Σημειώσεις
  alert:
    canceled: Η παραγγελία ακυρώθηκε
    canceled_description: Αυτή η παραγγελία δεν θα σταλεί.
    payment_pending: Η πληρωμή εκκρεμεί
    payment_pending_description: Απομένουν {amount} για να ολοκληρωθεί η πληρωμή.
  invoice:
    cta: Απόδειξη
    details: Στοιχεία τιμολογίου
    vat: "ΑΦΜ {vat} · {office}"
    error_title: Η απόδειξη δεν άνοιξε
    error_description: Δοκίμασε ξανά σε λίγο.
    error_missing: Η απόδειξη δεν είναι ακόμα διαθέσιμη.
  cancel:
    cta: Ακύρωση παραγγελίας
    confirm_title: "Ακύρωση της παραγγελίας #{id};"
    confirm_body: Η παραγγελία δεν θα σταλεί. Η ακύρωση δεν αναιρείται.
    keep: Όχι, κράτησέ τη
    confirm: Ναι, ακύρωσέ τη
    success: Η παραγγελία ακυρώθηκε
    error_title: Η παραγγελία δεν ακυρώθηκε
    error_description: Κάτι πήγε στραβά. Δοκίμασε ξανά.
    error_moved: Η παραγγελία προχώρησε και δεν ακυρώνεται πια.
    error_with_courier: Το δέμα σου είναι ήδη στην εταιρεία μεταφορών, οπότε η παραγγελία δεν ακυρώνεται πια. Επικοινώνησε με το κατάστημα για να κανονίσετε επιστροφή.
    error_courier_unreachable: Δεν μπορέσαμε να επικοινωνήσουμε με την εταιρεία μεταφορών για να ακυρώσουμε το δέμα σου. Δοκίμασε ξανά σε λίγα λεπτά.
en:
  title: "Order #{id}"
  placed: Placed {date} at {time}
  progress: Order progress
  stale:
    title: The order could not be refreshed
    description: You are seeing the order as it was before. Try again to see where it stands now.
    retry: Try again
  history:
    created: Order placed
    status: Status change
    payment: Payment
    shipping: Shipping
    refund: Refund
  pickup_point: Pickup point
  estimated_delivery: Estimated delivery
  estimated_pickup: Estimated ready for pickup
  delivery_address: Delivery address
  track: Track on {carrier}
  track_generic: Track the parcel
  shipping_label: Shipping label
  items: Items
  quantity: "Qty {quantity}"
  points_to_earn: "You'll earn {points} point | You'll earn {points} points"
  totals:
    subtotal: Subtotal
    discounts: Discounts
    gift_card: Gift card
    delivery: Delivery
    free: Free
    payment_fee: Payment method fee
    total: Total
    paid: Paid
  payment: Payment
  notes: Notes
  alert:
    canceled: This order was canceled
    canceled_description: This order will not be shipped.
    payment_pending: Payment pending
    payment_pending_description: "{amount} is still due to complete the payment."
  invoice:
    cta: Receipt
    details: Invoice details
    vat: "VAT {vat} · {office}"
    error_title: The receipt did not open
    error_description: Please try again in a moment.
    error_missing: The receipt is not available yet.
  cancel:
    cta: Cancel order
    confirm_title: "Cancel order #{id}?"
    confirm_body: The order will not be shipped. Canceling cannot be undone.
    keep: No, keep it
    confirm: Yes, cancel it
    success: Order canceled
    error_title: The order was not canceled
    error_description: Something went wrong. Please try again.
    error_moved: The order has moved on and can no longer be canceled.
    error_with_courier: Your parcel is already with the courier, so the order can no longer be canceled. Contact the store to arrange a return.
    error_courier_unreachable: We couldn't reach the courier to cancel your parcel. Try again in a few minutes.
</i18n>
