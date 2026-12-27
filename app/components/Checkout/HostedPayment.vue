<script lang="ts" setup>
/**
 * Takes the shopper to the page of the provider that takes the payment, Stripe
 * Checkout or Viva Smart Checkout: asks Django for it as it opens
 * (`useOrderCheckoutSession`) and sends the browser there. When there is none
 * it says why and offers to try again.
 *
 * One component for every provider and design. What is said of a try goes in a
 * live region that is there from the start: the button keeps the focus and the
 * page's alert the same words when a retry fails as well, so nothing else would
 * tell a screen reader.
 */
const props = defineProps<{
  order: OrderDetail
  provider: PaymentProviderEnum
}>()

const emit = defineEmits<{
  error: [failure: DescribedApiError]
  redirecting: []
}>()

/** What the shopper knows each provider by. */
const PROVIDER_NAMES: Record<PaymentProviderEnum, string> = {
  stripe: 'Stripe',
  viva_wallet: 'Viva Wallet',
}

const { t } = useStoreI18n('components/Checkout/HostedPayment')
const localePath = useLocalePath()
const { open } = useOrderCheckoutSession()

const opening = ref(false)
/** Why the last try opened no payment page: kept while it is tried again, so the button that was pressed stays. */
const failure = ref<DescribedApiError | null>(null)
const said = computed(() => {
  if (opening.value) return t('redirecting_to_checkout')
  return failure.value ? t('not_opened') : ''
})

async function openPaymentPage() {
  if (opening.value) return
  opening.value = true

  try {
    const checkoutUrl = await open(
      props.order,
      localePath({ name: 'checkout', query: { canceled: 'true' } }),
    )
    failure.value = null
    emit('redirecting')
    window.location.href = checkoutUrl
  }
  catch (error: unknown) {
    log.error({ action: 'checkout:paymentPage', provider: props.provider, error })
    failure.value = describeApiError(error, { title: t('checkout_error'), fallback: t('checkout_session_error'), opensPayment: true })
    emit('error', failure.value)
  }
  finally {
    opening.value = false
  }
}

onMounted(openPaymentPage)
</script>

<template>
  <div class="space-y-4">
    <p
      role="status"
      class="sr-only"
    >
      {{ said }}
    </p>

    <div
      v-if="opening"
      class="
        flex flex-col items-center justify-center space-y-4 rounded-lg
        bg-primary-100 p-8
        dark:bg-primary-900
      "
    >
      <UIcon
        name="i-heroicons-arrow-path"
        class="size-12 animate-spin text-primary"
      />
      <div class="text-center">
        <h3 class="mb-2 text-lg font-semibold">
          {{ t('redirecting_to_checkout') }}
        </h3>
        <p
          class="
            text-sm text-primary-950
            dark:text-primary-50
          "
        >
          {{ t('please_wait') }}
        </p>
      </div>
    </div>

    <UAlert
      v-if="failure && !opening"
      color="error"
      variant="soft"
      icon="i-heroicons-exclamation-circle"
      :title="failure.title"
      :description="failure.description"
    />

    <!-- Not `disabled` or `loading` meanwhile: either drops the focus. A second press does nothing. -->
    <div
      v-if="failure"
      class="mt-4"
    >
      <UButton
        :aria-disabled="opening"
        block
        size="lg"
        variant="subtle"
        color="info"
        icon="i-heroicons-arrow-path"
        @click="openPaymentPage"
      >
        {{ t('retry') }}
      </UButton>
    </div>

    <div
      class="
        flex items-start gap-2 rounded-lg bg-primary-100 p-3 text-xs
        text-primary-950
        dark:bg-primary-900 dark:text-primary-50
      "
    >
      <UIcon name="i-heroicons-shield-check" class="size-4 shrink-0" />
      <p>{{ t('secure_redirect_notice', { provider: PROVIDER_NAMES[provider] }) }}</p>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  redirecting_to_checkout: Μεταφορά στην σελίδα πληρωμής
  please_wait: Παρακαλώ περίμενε...
  checkout_error: Σφάλμα Checkout
  not_opened: Η σελίδα πληρωμής δεν άνοιξε.
  checkout_session_error: Αποτυχία δημιουργίας συνεδρίας πληρωμής
  retry: Επανάληψη
  secure_redirect_notice: Θα μεταφερθείς στην ασφαλή σελίδα πληρωμής της {provider}. Μην κλείσεις αυτό το παράθυρο.
en:
  redirecting_to_checkout: Taking you to the payment page
  please_wait: One moment…
  checkout_error: Checkout Error
  not_opened: The payment page did not open.
  checkout_session_error: The payment session could not be created
  retry: Try again
  secure_redirect_notice: You are being taken to {provider}'s secure payment page. Please do not close this window.
</i18n>
