<script lang="ts" setup>
const { loggedIn } = useUserSession()
const localePath = useLocalePath()
const { t, n } = useI18n()
const route = useRoute()
const toast = useToast()

const cartStore = useCartStore()
const { hasStockIssues, cart } = storeToRefs(cartStore)

watchEffect(() => {
  if (hasStockIssues.value) {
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
  giftCards,
  stockError,
  submitError,
  retryWait,
  legalTextsChanged,
  isStripePayment,
  isVivaWalletPayment,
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

// Summary of the selected shipping method, surfaced on the payment
// step in the right sidebar so the shopper can verify their pick
// without scrolling back. ``null`` on earlier steps so the alert
// stays hidden until shipping has actually been chosen.
//
// ``logoPath`` is sourced from the matching ``/api/v1/shipping/options``
// row (the same source the picker uses) so the sidebar mirrors what
// the shopper saw at step 2 — and the operator gets a single edit
// surface in Django admin that propagates everywhere.
const shippingLogoPath = computed(() => {
  const method = formState.shippingMethod
  if (!method) return null
  const match = shippingOptions.value.find(
    o => methodKeyForOption(o) === method,
  )
  return match?.logoPath ?? null
})

const shippingSummary = computed(() => {
  if (currentStep.value !== 2) return null
  const method = formState.shippingMethod
  const logoPath = shippingLogoPath.value
  if (method === 'box_now_locker') {
    const locker = formState.boxnowLocker
    return {
      method,
      logoPath,
      lockerName: locker?.name ?? null,
      lockerId: formState.boxnowLockerId || null,
      lockerAddress: locker?.addressLine1 ?? null,
    }
  }
  if (method === 'acs_smartpoint') {
    const station = formState.acsStation
    return {
      method,
      logoPath,
      lockerName: station?.name ?? null,
      lockerId: formState.acsStationExternalId || null,
      lockerAddress: [station?.addressLine1, station?.city]
        .filter(Boolean)
        .join(', ') || null,
    }
  }
  return { method, logoPath }
})

const handleStockRetry = () => {
  stockError.value = null
  onSubmit()
}

// The button, the stepper and the retry all submit the active step's form.
const { submitButton, submitStep, onStepSelect } = useCheckoutStepForm(currentStep)

const sidebarCtaLabel = computed(() =>
  currentStep.value === 2
    ? paymentOrderCtaLabel(isOnlinePayment.value, quote.value?.amountDue, t, n)
    : t('continue'),
)
const sidebarCtaIcon = computed(() =>
  currentStep.value === 2 ? undefined : 'i-heroicons-arrow-right',
)
// An order is only placed at a total the shopper sees: on the payment
// step Place order waits for one, and says why while there is none (the
// quote is refused, or never answered).
const quoteAccepted = computed(() => Boolean(quote.value?.expectedTotal))
const quoteMissing = computed(() => currentStep.value === 2 && !quotePending.value && !quoteAccepted.value)
const sidebarCtaDisabled = computed(() =>
  currentStep.value === 2 && (!formState.payWay || !quoteAccepted.value || retryWait.value > 0),
)
// Hide the sidebar CTA while the online-payment view owns the main
// column — that view ships its own Pay / Back controls.
const showSidebarCta = computed(() => !awaitsOnlinePayment.value)

// After every step change snap the viewport to the absolute top.
// On mobile the sidebar CTA lives below the order summary; firing it
// leaves the viewport at the bottom of the page, so the user lands
// on the new step's bottom edge and has to scroll back up to start
// filling the form. ``scrollIntoView({ block: 'start' })`` was the
// first attempt but the layout's ``sticky top-0`` header overlapped
// the stepper, so the user landed slightly below the page top. A
// plain ``window.scrollTo(0, 0)`` puts them at the unambiguous top
// of the page (just under the sticky header) every time.
//
// The focus goes to the open step of the stepper: a "Back" in a step leaves
// with it, and "Continue" stays at the end of a phone's page.
const main = useTemplateRef<HTMLElement>('main')
watch(currentStep, async () => {
  if (!import.meta.client) return
  await nextTick()
  main.value?.querySelector<HTMLElement>('[aria-current] button')?.focus({ preventScroll: true })
  window.scrollTo({ top: 0, behavior: 'smooth' })
})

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
  <WebsidePageWrapper class="max-w-6xl">
    <div
      class="
        flex flex-col gap-8 pt-2
        md:pt-4
        lg:flex-row
      "
    >
      <!-- Main Content -->
      <div
        ref="main"
        class="flex-1"
      >
        <OrderAwaitingPaymentReminder class="mb-6" />

        <!-- Stock Error Alert -->
        <CheckoutSubmitError
          class="mb-6"
          :error="submitError"
          :retry-wait="retryWait"
          :can-retry="currentStep === 2 && !sidebarCtaDisabled && !quotePending && !isSubmitting"
          @retry="submitStep"
        />

        <WebsideCheckoutStockErrorAlert
          v-if="stockError?.show"
          :stock-error="stockError"
          @dismiss="stockError = null"
          @retry="handleStockRetry"
        />

        <!-- Stepper. Header clicks go through ``onStepSelect`` so
             the per-step Zod schema gates forward jumps the same way
             the sidebar "Συνέχεια" / "Ολοκλήρωση Παραγγελίας" CTA
             does, while backward jumps are free. ``:linear="false"``
             is required: Reka's linear mode silently swallows clicks
             on future steps in ``mousedown.left`` before our handler
             runs, so we keep all the gating server-side. -->
        <Steps
          :model-value="currentStep"
          :linear="false"
          :items="[
            { title: t('steps.details'), icon: 'i-heroicons-user-circle' },
            { title: t('steps.delivery'), icon: 'i-heroicons-truck' },
            { title: t('steps.payment'), icon: 'i-heroicons-credit-card' },
          ]"
          class="mb-6"
          @update:model-value="onStepSelect"
        />

        <!-- Every order passes the first step: the store's delivery limits
             and pay ways are stated above its form. -->
        <CheckoutDeliveryAndPayment
          v-if="currentStep === 0 && !awaitsOnlinePayment"
          class="mb-6"
        />

        <NuxtErrorBoundary @error="onBoundaryError">
          <ChunkFailureBoundary>
            <!-- Online Payment View (Stripe or Viva Wallet) -->
            <WebsideCheckoutOnlinePaymentView
              v-if="awaitsOnlinePayment && createdOrder"
              :created-order="createdOrder"
              :selected-pay-way="selectedPayWay!"
              :is-stripe-payment="isStripePayment"
              :is-viva-wallet-payment="isVivaWalletPayment"
              @payment-error="onPaymentError"
              @back-to-form="backToForm"
            />

            <!-- Step 0: Personal Info -->
            <WebsideCheckoutStepPersonalInfo
              v-else-if="currentStep === 0"
              v-model:form-state="formState"
              :schema="step1Schema"
              :country-options="countryOptions"
              :server-errors="stepErrors[CHECKOUT_STEP.details]"
              :saved-addresses="savedAddresses"
              :selected-saved-address-id="selectedSavedAddressId"
              :mode="addressEntryMode"
              @next="() => nextStep(CHECKOUT_STEP.details)"
              @select-saved-address="selectSavedAddress"
              @use-new-address="useNewAddress"
              @edit-address="editSelectedAddress"
            />

            <!-- Step 1: Delivery: the method, the point or the address -->
            <WebsideCheckoutStepShipping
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

            <!-- Step 2: Payment -->
            <WebsideCheckoutStepPayment
              v-else-if="currentStep === 2"
              v-model:form-state="formState"
              :schema="step3Schema"
              :pay-way-options="quotedPayWayOptions"
              @submit="onSubmit"
              @back="prevStep"
            />
          </ChunkFailureBoundary>

          <template #error="{ error, clearError }">
            <UAlert
              :title="t('payment_error_title')"
              :description="t('payment_error_description')"
              color="error"
              variant="subtle"
              icon="i-heroicons-exclamation-triangle"
              class="mb-4"
              :actions="[
                {
                  label: t('retry'),
                  color: 'neutral',
                  variant: 'outline',
                  onClick: () => handleBoundaryRetry(error, clearError),
                },
              ]"
            />
          </template>
        </NuxtErrorBoundary>
      </div>

      <!-- Sidebar -->
      <div
        class="
          w-full
          lg:w-[400px]
        "
      >
        <div class="lg:sticky lg:top-4">
          <WebsideCheckoutSidebar
            :quote="quote"
            :quoted-for="quotedFor"
            :quote-refusal="quoteRefusal"
            :include-shipping="currentStep >= 1"
            :shipping-country="formState.country"
            :shipping-summary="shippingSummary"
            @retry-quote="retryQuote"
          >
            <template #items>
              <WebsideCheckoutItems />
            </template>

            <template #offer>
              <CheckoutOffer
                :offer="offer"
                :currency="quote?.currency"
                :busy="offerBusy"
                :add="addOffer"
              />
            </template>

            <template #coupon>
              <WebsideCheckoutCouponInput />
            </template>

            <template #gift-card>
              <WebsideCheckoutGiftCardInput
                :applied-cards="giftCards"
                @applied="onGiftCardApplied"
                @removed="onGiftCardRemoved"
              />
            </template>

            <template #loyalty>
              <!-- Loyalty Points Redemption (logged in) -->
              <LoyaltyRedemption
                v-if="loggedIn"
                :currency="cart?.currency ?? 'EUR'"
                :max-discount-amount="quote?.freeThresholdValue ?? null"
                @redeemed="onLoyaltyRedeemed"
                @cleared="onLoyaltyCleared"
              />
              <!-- Guest CTA to sign up and earn points -->
              <WebsideCheckoutGuestLoyaltyCTA v-else />
            </template>

            <template #points-earned>
              <!-- Loyalty Points Earned Preview -->
              <WebsideCheckoutPointsEarned />
            </template>

            <template #button>
              <CheckoutConsentOptIn
                v-if="showSidebarCta && currentStep === 2 && newsletter.available.value"
                v-model="newsletter.wants.value"
                name="newsletter"
                :consent="newsletter.consent.value"
              />
              <LegalGuaranteeReminder v-if="showSidebarCta && currentStep === 2" />
              <WebsideCheckoutTermsNotice
                v-if="showSidebarCta && currentStep === 2"
                purchase="order"
                :changed="legalTextsChanged"
              />
              <UButton
                v-if="showSidebarCta"
                v-bind="submitButton"
                size="lg"
                color="success"
                block
                trailing
                :icon="sidebarCtaIcon"
                :loading="isSubmitting || (currentStep === 2 && quotePending)"
                :disabled="sidebarCtaDisabled"
                :aria-describedby="currentStep === 2 && retryWait > 0 ? 'checkout-cta-wait' : undefined"
                data-testid="checkout-sidebar-cta"
                :ui="{ trailingIcon: 'ms-0' }"
              >
                {{ sidebarCtaLabel }}
              </UButton>
              <!-- Place order waits for the earlier order's payment. No live
                   region: the alert says the wait once, this counts it. -->
              <p
                v-if="showSidebarCta && currentStep === 2 && retryWait > 0"
                id="checkout-cta-wait"
                data-testid="checkout-cta-wait"
                class="text-sm text-warning tabular-nums"
              >
                {{ t('form.submit.error.payment_in_progress_wait', { time: formatCountdown(retryWait) }) }}
              </p>
              <!-- Why Place order waits; a refusal is said beside the
                   total above. -->
              <p
                v-if="showSidebarCta && quoteMissing && !quoteRefusal"
                role="status"
                data-testid="checkout-sidebar-cta-reason"
                class="text-sm text-warning"
              >
                {{ t('form.submit.error.quote_unavailable_cta') }}
              </p>
            </template>
          </WebsideCheckoutSidebar>
        </div>
      </div>
    </div>

    <!-- The checkout has no site footer; the withdrawal function's link and
         the cookie settings (the banner says they are at the bottom of every
         page) are on it. A new tab for the withdrawal, so the checkout keeps
         what was typed. -->
    <div class="mt-8 flex flex-wrap items-center justify-center gap-x-6">
      <WithdrawalLink
        target="_blank"
        class="
          flex min-h-11 items-center text-sm text-muted underline
          underline-offset-4
          hover:text-default
        "
      />
      <CookieSettingsButton
        class="
          flex min-h-11 items-center text-sm text-muted underline
          underline-offset-4
          hover:text-default
        "
      />
    </div>
  </WebsidePageWrapper>
</template>
