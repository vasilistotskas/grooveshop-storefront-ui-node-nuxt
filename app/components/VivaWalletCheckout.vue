<script setup lang="ts">
interface Props {
  order: OrderDetail
  payWay: PayWay
}

const props = defineProps<Props>()

const emit = defineEmits<{
  error: [failure: DescribedApiError]
  redirecting: []
}>()

const { t } = useStoreI18n('components/VivaWalletCheckout')
const localePath = useLocalePath()
const { open } = useOrderCheckoutSession()

const processing = ref(false)
/** Why the last try opened no payment page: kept while it is tried again, so the button that was pressed stays. */
const failure = ref<DescribedApiError | null>(null)

const createCheckoutSession = async () => {
  if (processing.value) return

  processing.value = true

  try {
    const checkoutUrl = await open(
      props.order,
      localePath({ name: 'checkout', query: { canceled: 'true' } }),
    )
    failure.value = null
    emit('redirecting')
    window.location.href = checkoutUrl
  }
  catch (err: unknown) {
    log.error({ action: 'vivaWallet:checkoutSession', error: err })
    failure.value = describeApiError(err, { title: t('checkout_error'), fallback: t('checkout_session_error'), opensPayment: true })
    emit('error', failure.value)
  }
  finally {
    processing.value = false
  }
}

const sessionCreated = ref(false)

// Automatically create checkout session on component mount (client-side only)
// This is a mutation operation that redirects the user to Viva Wallet's checkout page
onMounted(() => {
  if (!sessionCreated.value && !processing.value) {
    sessionCreated.value = true
    createCheckoutSession()
  }
})
</script>

<template>
  <div class="space-y-4">
    <div
      v-if="processing"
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
      v-if="failure && !processing"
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
        :aria-disabled="processing"
        :class="{ 'cursor-not-allowed opacity-75': processing }"
        block
        size="lg"
        variant="subtle"
        color="info"
        icon="i-heroicons-arrow-path"
        @click="createCheckoutSession"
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
      <p>{{ t('secure_redirect_notice') }}</p>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  redirecting_to_checkout: Μεταφορά στην σελίδα πληρωμής
  please_wait: Παρακαλώ περίμενε...
  checkout_error: Σφάλμα Checkout
  checkout_session_error: Αποτυχία δημιουργίας συνεδρίας πληρωμής
  retry: Επανάληψη
  secure_redirect_notice: Θα μεταφερθείς στην ασφαλή σελίδα πληρωμής της Viva Wallet. Μην κλείσεις αυτό το παράθυρο.
en:
  redirecting_to_checkout: Taking you to the payment page
  please_wait: One moment…
  checkout_error: Checkout Error
  checkout_session_error: The payment session could not be created
  retry: Try again
  secure_redirect_notice: You are being taken to Viva Wallet's secure payment page. Please do not close this window.
</i18n>
