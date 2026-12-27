<script lang="ts" setup>
const { loggedIn } = useUserSession()
const localePath = useLocalePath()
const { t, n } = useI18n()
const route = useRoute()
const toast = useToast()

const cartStore = useCartStore()
const { hasProblems, cart } = storeToRefs(cartStore)

watchEffect(() => {
  if (hasProblems.value) {
    navigateTo(localePath('cart'))
  }
})

// Handle return from payment provider after cancellation or failure.
// Viva Wallet and Stripe hosted checkout redirect back to this page with
// ?canceled=true or ?error=<code> when the user cancels or payment fails.
onMounted(() => {
  if (route.query.canceled) {
    toast.add({
      title: t('payment_canceled'),
      description: t('payment_canceled_description'),
      color: 'warning',
    })
  }
  else if (route.query.error) {
    toast.add({
      title: t('payment_error_title'),
      description: t('payment_error_description'),
      color: 'error',
    })
  }
})

const {
  formState,
  selectedPayWay,
  selectedCountry,
  payWays,
  countryOptions,
  postcodeExample,
  regionOptions,
  retryRegions,
  payWayOptions,
  step1Schema,
  step2Schema,
  step3Schema,
  savedAddresses,
  selectedSavedAddressId,
  selectSavedAddress,
  addressIdsNeedingUpdate,
  editSelectedAddress,
  addressEntryMode,
  useNewAddress,
  b2bInvoicingEnabled,
  acsEnabled,
  refetchShippingOptions,
  shippingOptionsError,
  shippingOverWeight,
  retryShippingOptions,
  shippingOptions,
} = await useCheckoutForm()

// The order's newsletter box: unticked, offered when the store can honour
// it, asked for once the order exists.
const newsletter = await useNewsletterOptIn({ source: 'checkout', failureTitle: () => t('newsletter_failed') })

const {
  currentStep,
  stepErrors,
  quote,
  quotedFor,
  quotePending,
  quoteRefusal,
  retryQuote,
  offer,
  offerBusy,
  addOffer,
  createdOrder,
  isSubmitting,
  orderHeld,
  loyaltyDiscount,
  giftCards,
  stockError,
  submitError,
  retryWait,
  legalTextsChanged,
  paymentProvider,
  isOnlinePayment,
  awaitsOnlinePayment,
  onSubmit,
  nextStep,
  prevStep,
  backToForm,
  onPaymentError,
  onLoyaltyRedeemed,
  onLoyaltyCleared,
  onGiftCardApplied,
  onGiftCardRemoved,
  fireInitiateCheckout,
} = useCheckoutSubmit({
  formState,
  selectedPayWay,
  payWays,
  selectedCountry,
  refetchShippingOptions,
  shippingOverWeight,
  onOrderCreated: order => newsletter.subscribeIfAsked(order.email),
})

// The pay ways at the fee the quote charges for each.
const quotedPayWayOptions = useQuotedPayWayOptions(payWayOptions, quote)

// Meta Pixel: InitiateCheckout fires once when the customer lands on
// the checkout page. The eventID is stashed inside useCheckoutSubmit
// so the order POST body forwards it to Django for server-side dedup.
onMounted(() => {
  fireInitiateCheckout()
})

const handleStockRetry = () => {
  stockError.value = null
  onSubmit()
}

// The button, the stepper and the retry all submit the active step's form.
const { submitButton, submitStep, onStepSelect } = useCheckoutStepForm(currentStep)

// An order is only placed at a total the shopper sees: on the payment
// step the button waits for one, and says why while there is none (the
// quote is refused, or never answered).
const quoteMissing = computed(() => currentStep.value === 2 && !quotePending.value && !quote.value?.expectedTotal)
// The button never loses the focus over it: `aria-disabled`, and the submit
// does nothing meanwhile (`orderHeld`).
const ctaHeld = computed(() => currentStep.value === 2 && orderHeld.value)
const ctaBusy = computed(() => ctaHeld.value && (isSubmitting.value || quotePending.value))
const loadingIcon = useAppConfig().ui.icons.loading

// "Pay …" names the quote's amount due, the summary's total and the one
// the order is placed at.
const ctaLabel = computed(() => {
  if (currentStep.value === 0) return t('continue_to_delivery')
  if (currentStep.value === 1) return t('continue_to_payment')
  return paymentOrderCtaLabel(isOnlinePayment.value, quote.value?.amountDue, t, n)
})

// The online-payment view owns the main column once the order exists:
// it has its own Pay / Back controls.
const showNavigation = computed(() => !awaitsOnlinePayment.value)

useCheckoutPlace(currentStep, awaitsOnlinePayment)

const onBoundaryError = (error: unknown) => {
  log.error({ action: 'checkout:boundary', error })
  toast.add({
    title: t('payment_error_title'),
    description: t('payment_error_description'),
    color: 'error',
  })
}

const handleBoundaryRetry = (error: unknown, clearError: () => void) => {
  log.warn('checkout:boundary-retry', String((error as Error)?.message ?? ''))
  clearError()
}

useSeoMeta({
  // The per-locale checkout file (i18n/locales/checkout/el-GR.json)
  // merges its keys at the root of the locale messages, so the
  // title lives at `title` — not under a `checkout.` namespace.
  // Using `t('checkout.title')` silently rendered the raw key.
  title: () => t('title'),
})
</script>

<template>
  <div class="flex flex-1 flex-col">
    <UContainer
      class="
        flex w-full flex-1 flex-col gap-6 py-6
        lg:gap-8 lg:py-8
      "
    >
      <!-- The page's heading for assistive tech; the progress strip carries
           the wayfinding on screen. -->
      <PageTitle
        :text="t('title')"
        class="sr-only"
      />

      <!-- Clicks go through `onStepSelect`: backward jumps are free, a
           forward one submits the active step first. -->
      <div ref="stepper">
        <CheckoutProgressSteps
          :current="currentStep"
          :payment-chosen="Boolean(formState.payWay)"
          @select="onStepSelect"
        />
      </div>

      <div
        class="
          grid grid-cols-[minmax(0,1fr)] gap-6
          lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-14
        "
      >
        <div class="flex min-w-0 flex-col gap-6">
          <OrderAwaitingPaymentReminder />

          <CheckoutSubmitError
            :error="submitError"
            :retry-wait="retryWait"
            :can-retry="currentStep === 2 && !orderHeld"
            @retry="submitStep"
          />

          <CheckoutStockErrorAlert
            v-if="stockError?.show"
            :stock-error="stockError"
            @dismiss="stockError = null"
            @retry="handleStockRetry"
          />

          <!-- Every order passes the first step: the store's delivery limits
               and pay ways are stated above its form. -->
          <CheckoutDeliveryAndPayment v-if="currentStep === 0 && !awaitsOnlinePayment" />

          <NuxtErrorBoundary @error="onBoundaryError">
            <ChunkFailureBoundary>
              <!-- Stripe or Viva Wallet, once the order exists. -->
              <CheckoutOnlinePaymentView
                v-if="awaitsOnlinePayment && createdOrder && paymentProvider"
                :order="createdOrder"
                :provider="paymentProvider"
                @payment-error="onPaymentError"
                @back-to-form="backToForm"
              />

              <CheckoutStepPersonalInfo
                v-else-if="currentStep === 0"
                v-model:form-state="formState"
                :schema="step1Schema"
                :country-options="countryOptions"
                :server-errors="stepErrors[CHECKOUT_STEP.details]"
                :saved-addresses="savedAddresses"
                :selected-saved-address-id="selectedSavedAddressId"
                :address-ids-needing-update="addressIdsNeedingUpdate"
                :mode="addressEntryMode"
                @next="() => nextStep(CHECKOUT_STEP.details)"
                @select-saved-address="selectSavedAddress"
                @use-new-address="useNewAddress"
                @edit-address="editSelectedAddress"
              />

              <CheckoutStepShipping
                v-else-if="currentStep === 1"
                v-model:form-state="formState"
                :schema="step2Schema"
                :api-options="shippingOptions"
                :quoted-options="quote?.shippingOptions ?? null"
                :quote-pending="quotePending"
                :options-error="shippingOptionsError"
                :over-weight="shippingOverWeight"
                :region-options="regionOptions"
                :retry-regions="retryRegions"
                :postcode-example="postcodeExample"
                :selected-country="selectedCountry"
                :acs-enabled="acsEnabled"
                :b2b-invoicing-enabled="b2bInvoicingEnabled"
                :mode="addressEntryMode"
                :selected-saved-address-id="selectedSavedAddressId"
                :server-errors="stepErrors[CHECKOUT_STEP.delivery]"
                @next="() => nextStep(CHECKOUT_STEP.delivery)"
                @back="prevStep"
                @retry-options="retryShippingOptions"
              />

              <CheckoutStepPayment
                v-else-if="currentStep === 2"
                v-model:form-state="formState"
                v-model:newsletter-wanted="newsletter.wants.value"
                :schema="step3Schema"
                :pay-way-options="quotedPayWayOptions"
                :is-submitting="isSubmitting"
                :legal-texts-changed="legalTextsChanged"
                :newsletter-consent="newsletter.available.value ? newsletter.consent.value : null"
                @submit="onSubmit"
              />
            </ChunkFailureBoundary>

            <template #error="{ error, clearError }">
              <UAlert
                :title="t('payment_error_title')"
                :description="t('payment_error_description')"
                :actions="[{
                  label: t('retry'),
                  color: 'neutral',
                  variant: 'outline',
                  onClick: () => handleBoundaryRetry(error, clearError),
                }]"
                icon="i-lucide-triangle-alert"
                color="error"
                variant="soft"
              />
            </template>
          </NuxtErrorBoundary>

          <!-- Below `lg` the summary with the total sits after the button, so
               the total is stated here, above it (art. 8(2) of Directive
               2011/83/EU). From `lg` the sticky summary sits beside it. -->
          <div
            v-if="showNavigation"
            class="flex flex-col gap-3"
          >
            <p
              v-if="currentStep === 2 && quote?.amountDue != null"
              data-testid="checkout-total-to-pay"
              class="
                text-end text-sm text-toned
                lg:hidden
              "
            >
              {{ t('total_to_pay', { total: n(quote.amountDue, 'currency') }) }}
            </p>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <UButton
                v-if="currentStep > 0"
                :label="t('back')"
                icon="i-lucide-chevron-left"
                color="neutral"
                variant="ghost"
                size="lg"
                @click="prevStep"
              />
              <UButton
                v-bind="submitButton"
                :label="ctaLabel"
                :icon="ctaBusy ? loadingIcon : currentStep === 2 ? 'i-lucide-lock' : undefined"
                :trailing-icon="currentStep === 2 ? undefined : 'i-lucide-arrow-right'"
                :color="currentStep === 2 ? 'secondary' : 'neutral'"
                :aria-disabled="ctaHeld"
                :aria-busy="ctaBusy"
                :aria-describedby="currentStep === 2 && retryWait > 0 ? 'checkout-cta-wait' : undefined"
                size="xl"
                data-testid="checkout-cta"
                class="
                  ms-auto
                  max-sm:flex-1 max-sm:justify-center
                "
                :ui="{ leadingIcon: ctaBusy && 'animate-spin' }"
              />
            </div>
          </div>
          <!-- The order waits for the earlier one's payment. No live region: the
               alert above says the wait once, this counts it down. -->
          <p
            v-if="showNavigation && currentStep === 2 && retryWait > 0"
            id="checkout-cta-wait"
            data-testid="checkout-cta-wait"
            class="text-end text-sm text-warning tabular-nums"
          >
            {{ t('form.submit.error.payment_in_progress_wait', { time: formatCountdown(retryWait) }) }}
          </p>
          <!-- The order waits for a total to accept: why there is none. -->
          <p
            v-if="showNavigation && quoteMissing"
            role="status"
            data-testid="checkout-cta-reason"
            class="text-end text-sm text-warning"
          >
            {{ quoteRefusal ?? t('form.submit.error.quote_unavailable_cta') }}
          </p>
        </div>

        <div class="lg:sticky lg:top-[calc(var(--ui-header-height)+1.5rem)]">
          <CheckoutSidebar
            :quote="quote"
            :quoted-for="quotedFor"
            :quote-refusal="quoteRefusal"
            :include-shipping="currentStep >= 1"
            :shipping-country="formState.country"
            @retry-quote="retryQuote"
          >
            <template #items>
              <CheckoutItems />
            </template>

            <template #offer>
              <CheckoutOffer
                :offer="offer"
                :currency="quote?.currency"
                :busy="offerBusy"
                :add="addOffer"
              />
            </template>

            <!-- As the boards draw it: codes and gift cards while the shopper
                 fills in the order, points on the payment page. -->
            <template
              v-if="currentStep < 2"
              #coupon
            >
              <CheckoutCouponInput />
            </template>

            <template
              v-if="currentStep < 2"
              #gift-card
            >
              <CheckoutGiftCardInput
                :applied-cards="giftCards"
                @applied="onGiftCardApplied"
                @removed="onGiftCardRemoved"
              />
            </template>

            <template
              v-if="currentStep === 2"
              #loyalty
            >
              <CheckoutPointsPanel
                v-if="loggedIn"
                :currency="cart?.currency ?? 'EUR'"
                :max-discount-amount="quote?.freeThresholdValue ?? null"
                :redemption="loyaltyDiscount"
                @redeemed="onLoyaltyRedeemed"
                @cleared="onLoyaltyCleared"
              />
              <CheckoutGuestLoyaltyCTA v-else />
            </template>

            <template #points-earned>
              <CheckoutPointsEarned />
            </template>
          </CheckoutSidebar>
        </div>
      </div>
    </UContainer>

    <CheckoutLegalFooter />
  </div>
</template>
