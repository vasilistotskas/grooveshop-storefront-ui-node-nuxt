/**
 * The order this browser's checkout placed that still waits for its online
 * payment (`rememberAwaitingPaymentOrder`), read again from Django: `null`
 * when there is none or Django does not offer it a payment link right now
 * (`offersPaymentLink`).
 *
 * An order that is paid, closed or no longer readable is forgotten; one that
 * takes no link for now (a payment the provider is processing) and a failed
 * read are kept, and the next read asks again. Browser only: the order is kept
 * in `localStorage`. It never rejects.
 */
export async function readUnpaidOrder(languageCode: string): Promise<OrderDetail | null> {
  const seen = keptAwaitingPaymentOrder()
  if (!seen) return null
  const { uuid } = seen
  try {
    const found = await $api<RetrieveOrderByUuidResponse>(`/api/orders/uuid/${uuid}`, {
      method: 'GET',
      query: { languageCode },
    })
    // No hold: paid or closed, nothing left to pay for.
    if (!found.paymentHoldExpiresAt) {
      forgetAwaitingPaymentOrder(uuid)
      return null
    }
    // A link opened elsewhere (the order's page) may have moved it.
    updateAwaitingPaymentOrder(seen, found.paymentHoldExpiresAt)
    // A payment the provider is processing, or a charge the store
    // reviews, takes no link for now but may still end unpaid: kept,
    // and shown once it takes one again.
    return offersPaymentLink(found) ? found : null
  }
  catch (error) {
    const { status } = describeApiError(error)
    // Gone, or no longer this reader's (a guest's link past its days).
    if (status === 404 || status === 403) {
      forgetAwaitingPaymentOrder(uuid)
    }
    log.warn({ action: 'order:awaitingPayment', status, error })
    return null
  }
}

/**
 * That order for the cart and the checkout, read once the page has mounted
 * (`null` until then). Django keeps the cart while such an order is unpaid, so
 * a shopper who left the provider's page comes back to the same cart; the two
 * pages show this order (`OrderAwaitingPaymentReminder`) so it is paid instead
 * of placed again.
 */
export function useAwaitingPaymentOrder() {
  const { locale } = useI18n({ useScope: 'global' })
  const order = ref<OrderDetail | null>(null)

  onMounted(async () => {
    order.value = await readUnpaidOrder(locale.value)
  })

  return order
}
