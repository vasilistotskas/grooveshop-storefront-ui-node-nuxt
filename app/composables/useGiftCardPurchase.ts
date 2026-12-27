import type { Stripe, StripeCardElement, StripeElements } from '@stripe/stripe-js'
import { zPaymentProviderEnum } from '~~/shared/openapi/zod.gen'

/**
 * Buying a gift card: the amounts the store sells (its settings), the
 * card processors it takes the payment through, the purchase request,
 * and the card payment in place when the processor answers with a
 * client secret (a hosted processor sends the buyer to its own page).
 *
 * A purchase names the version of the terms of use and the privacy policy
 * the page's notice links, as an order does (`useCheckoutLegalTexts`): none
 * starts while one of them changed since the buyer was shown it, or has no
 * text in the page's language.
 *
 * Shared by every drawing of the page (`Storefront/GiftCards.vue` and the
 * webside copy); each keeps its own form, steps and copy. The error
 * lines are the calling page's `errors.*` messages. Call it from the
 * body's `<script setup>`.
 */
export interface GiftCardPurchaseForm {
  amount: number | undefined
  buyerEmail: string
  recipientEmail: string
  recipientName: string
  senderName: string
  message: string
}

export interface GiftCardPurchaseInputs {
  /** The page's form, read when the purchase starts. */
  form: GiftCardPurchaseForm
  /** When to email the card (ISO); left out, Django sends it right after payment. */
  deliverAt?: MaybeRefOrGetter<string | undefined>
  /** The card payment went through. */
  onPaid: () => void
  /** The page's own `t`: the error lines are in its messages. */
  t: ReturnType<typeof useI18n>['t']
}

// The card processors a gift card can be paid through, primary first.
// Typed by the generated enum (Django's payment registry), so a provider
// Django drops fails the build here instead of matching nothing.
const GIFT_CARD_PROVIDERS: readonly PaymentProviderEnum[] = [
  zPaymentProviderEnum.enum.viva_wallet,
  zPaymentProviderEnum.enum.stripe,
]

export function useGiftCardPurchase({ form, deliverAt, onPaid, t }: GiftCardPurchaseInputs) {
  const tenantStore = useTenantStore()
  const { $i18n } = useNuxtApp()
  const legalTexts = useCheckoutLegalTexts()

  // Purchase bounds are the store's settings, as Django resolves them. A
  // bound that could not be read is left to Django, which validates the
  // amount anyway.
  const { values } = useStoreSettings()
  const minAmount = computed(() => giftCardAmountBound(values.value?.giftCardMinAmount))
  const maxAmount = computed(() => giftCardAmountBound(values.value?.giftCardMaxAmount))
  const validityDays = computed(() => giftCardValidityDays(values.value?.giftCardValidityDays))

  // Which processors the store offers comes from its pay-way list, so a
  // merchant who disables a provider hides it here too.
  const { data: payWays } = useLazyAsyncData(
    'gift-cards:pay-ways',
    () => $api<Pagination<PayWay>>('/api/pay-way', {
      method: 'GET',
      headers: useRequestHeaders(),
    }).catch(() => null),
    { default: () => null },
  )
  const availableProviders = computed(() => {
    const codes = new Set(
      (payWays.value?.results ?? [])
        .filter(payWay => payWay.settlement === 'online' && payWay.active)
        .map(payWay => payWay.providerCode ?? ''),
    )
    if (!tenantStore.stripePublishableKey) {
      codes.delete(zPaymentProviderEnum.enum.stripe)
    }
    return GIFT_CARD_PROVIDERS.filter(code => codes.has(code))
  })
  // The shopper's pick, kept only while the store still offers it: until then
  // (and after the processor they chose is switched off) the first is chosen.
  // Derived, not copied from the list by a watcher, which a server render
  // never runs once the list has been read.
  const pickedProvider = ref<PaymentProviderEnum | undefined>(undefined)
  const selectedProvider = computed<PaymentProviderEnum | undefined>({
    get: () => pickedProvider.value && availableProviders.value.includes(pickedProvider.value)
      ? pickedProvider.value
      : availableProviders.value[0],
    set: (provider) => {
      pickedProvider.value = provider
    },
  })

  const step = ref<'form' | 'payment' | 'success'>('form')
  const submitting = ref(false)
  const purchaseError = ref<string | null>(null)
  // The page alone knows of a purchase that waits for its payment.
  usePageHold().holdWhile(() => submitting.value || step.value === 'payment')
  const clientSecret = ref<string | null>(null)
  const purchasedAmount = ref(0)
  const recipientEmailDisplay = ref('')

  /**
   * The version of each legal text a purchase in `language` names, or `null`
   * when none may start, which `purchaseError` then says.
   */
  const readLegalDocuments = async (language: string): Promise<ShownLegalDocumentRequest[] | null> => {
    try {
      const legal = await legalTexts.versionsFor(language)
      if (legal.outcome === 'shown') return legal.documents
      if (legal.outcome === 'unavailable') {
        log.error({ action: 'giftcard:legalTextUnavailable', document: legal.document, locale: language })
      }
      purchaseError.value = t(legal.outcome === 'changed' ? 'errors.legal_changed' : 'errors.legal_unavailable')
    }
    catch (error) {
      log.error({ action: 'giftcard:legalTextsUnread', error })
      purchaseError.value = describeApiError(error, { fallback: t('errors.legal_unread') }).description
    }
    return null
  }

  /** Why Django did not start the purchase; a refused legal text is read again for the next try. */
  const describeRefusal = (error: unknown): string => {
    const refusal = legalTextRefusalOf(apiErrorBodyOf(error))
    if (refusal?.outcome === 'changed') {
      void legalTexts.refusedAsChanged(refusal.documents)
      return t('errors.legal_changed')
    }
    if (refusal?.outcome === 'unavailable') {
      legalTexts.refusedAsUnavailable(refusal.documents)
      return t('errors.legal_unavailable')
    }
    return describeApiError(error, { fallback: t('errors.purchase_failed'), opensPayment: true }).description
  }

  const startPurchase = async () => {
    if (submitting.value) return
    if (!selectedProvider.value) {
      purchaseError.value = t('errors.no_provider')
      return
    }
    purchaseError.value = null
    submitting.value = true
    // What the button said when it was pressed, and the language of the texts
    // beside it: read before any wait, during which the page can change.
    const language = $i18n.locale.value
    const purchase = {
      amount: form.amount,
      buyerEmail: form.buyerEmail,
      recipientEmail: form.recipientEmail,
      recipientName: form.recipientName || undefined,
      senderName: form.senderName || undefined,
      message: form.message || undefined,
      deliverAt: toValue(deliverAt),
      paymentProvider: selectedProvider.value,
    }
    try {
      const legalDocuments = await readLegalDocuments(language)
      if (!legalDocuments) return

      const response = await $api<{
        purchaseUuid: string
        provider: string
        clientSecret?: string
        paymentIntentId?: string
        checkoutUrl?: string
        amount: string | number
        currency: string
      }>('/api/giftcard/purchase', {
        method: 'POST',
        headers: { 'X-Language': language },
        body: { ...purchase, legalDocuments },
      })

      // Viva Smart Checkout is a hosted redirect — the buyer pays on
      // Viva's page and returns via /checkout/viva-return, which lands
      // on /gift-cards/success for status polling.
      if (response.checkoutUrl) {
        window.location.assign(response.checkoutUrl)
        return
      }

      clientSecret.value = response.clientSecret ?? null
      purchasedAmount.value = Number(response.amount)
      recipientEmailDisplay.value = purchase.recipientEmail
      step.value = 'payment'
    }
    catch (error) {
      purchaseError.value = describeRefusal(error)
    }
    finally {
      submitting.value = false
    }
  }

  // ── Stripe card confirmation (lean clone of StripePayment.vue) ──────
  const stripe = ref<Stripe | null>(null)
  const elements = ref<StripeElements | null>(null)
  const cardElement = ref<StripeCardElement | null>(null)
  /** The element the card field mounts into (`ref="cardElementRef"`). */
  const cardElementRef = ref<HTMLElement>()
  const isCardComplete = ref(false)
  const cardError = ref('')
  const paying = ref(false)

  const initializeStripe = async () => {
    if (!cardElementRef.value || stripe.value) return
    try {
      const { onLoaded } = useScriptStripe()
      onLoaded(({ Stripe }) => {
        try {
          stripe.value = Stripe(tenantStore.stripePublishableKey)
          elements.value = stripe.value!.elements()
          cardElement.value = elements.value.create('card', {
            style: { base: { fontSize: '16px' } },
          })
          cardElement.value.mount(cardElementRef.value!)
          cardElement.value.on('change', (event) => {
            isCardComplete.value = event.complete
            cardError.value = event.error ? event.error.message : ''
          })
        }
        catch (err) {
          log.error({ action: 'giftcard:stripeInit', error: err })
          cardError.value = t('errors.stripe_init')
        }
      })
    }
    catch (err) {
      log.error({ action: 'giftcard:stripeSetup', error: err })
      cardError.value = t('errors.stripe_init')
    }
  }

  watch(cardElementRef, (newRef) => {
    if (newRef && !stripe.value) {
      nextTick(() => initializeStripe())
    }
  })

  const confirmPayment = async () => {
    if (!stripe.value || !cardElement.value || !clientSecret.value) return
    paying.value = true
    cardError.value = ''
    try {
      const result = await stripe.value.confirmCardPayment(clientSecret.value, {
        payment_method: {
          card: cardElement.value,
          billing_details: {
            name: form.senderName || undefined,
            email: form.buyerEmail,
          },
        },
      })
      if (result.error) {
        cardError.value = result.error.message || t('errors.payment_failed')
        return
      }
      step.value = 'success'
      onPaid()
    }
    catch (error) {
      log.error({ action: 'giftcard:confirmPayment', error })
      cardError.value = t('errors.payment_failed')
    }
    finally {
      paying.value = false
    }
  }

  return {
    minAmount,
    maxAmount,
    validityDays,
    availableProviders,
    selectedProvider,
    step,
    submitting,
    purchaseError,
    /** The legal texts that changed since the buyer was shown them, for the terms notice. */
    legalTextsChanged: legalTexts.changed,
    purchasedAmount,
    recipientEmailDisplay,
    startPurchase,
    cardElementRef,
    isCardComplete,
    cardError,
    paying,
    confirmPayment,
  }
}
