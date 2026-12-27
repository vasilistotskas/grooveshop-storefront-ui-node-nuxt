/**
 * Says that the payment was canceled or failed to a shopper the provider's page
 * sent back (`?canceled`, `?error`): on the checkout, or on the cart page when the
 * checkout does not take their cart (`middleware/checkout-admission.ts`, which
 * passes the two on: a message of a server that redirects is lost). Once: the
 * address then says it no more.
 */
export function usePaymentReturnNotice() {
  const route = useRoute()
  const router = useRouter()
  const toast = useToast()
  const { t } = useI18n({ useScope: 'global' })

  onMounted(() => {
    const { canceled, error, ...query } = route.query
    if (canceled) {
      toast.add({ title: t('payment_canceled'), description: t('payment_canceled_description'), color: 'warning' })
    }
    else if (error) {
      toast.add({ title: t('payment_error_title'), description: t('payment_error_description'), color: 'error' })
    }
    else return
    router.replace({ query, hash: route.hash }).catch(() => {})
  })
}
