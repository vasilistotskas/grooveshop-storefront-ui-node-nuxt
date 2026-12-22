<script lang="ts" setup>
/**
 * Why the order was not placed, on the checkout page of every design. A
 * refusal for an earlier order of the cart that may already be paid
 * (`payment_in_progress`) also links that order, when this browser placed it,
 * and offers the retry once the time Django gave has passed.
 */
const props = defineProps<{
  error: CheckoutFailure | null
  /** The order can be placed from here: the payment step, with a total to accept. */
  canRetry: boolean
}>()

const emit = defineEmits<{
  retry: []
}>()

const { t } = useStoreI18n('components/Checkout/SubmitError')
const localePath = useLocalePath()

const waiting = ref(false)
let waitTimer: ReturnType<typeof setTimeout> | undefined

watch(() => props.error?.paymentInProgress, (refusal) => {
  clearTimeout(waitTimer)
  waiting.value = Boolean(refusal)
  if (!refusal) return
  waitTimer = setTimeout(() => {
    waiting.value = false
  }, refusal.retryAfterSeconds * 1000)
}, { immediate: true })

onBeforeUnmount(() => {
  clearTimeout(waitTimer)
})
</script>

<template>
  <ApiErrorAlert :error="error">
    <template v-if="error?.paymentInProgress" #actions>
      <UButton
        :label="t('retry')"
        :disabled="waiting || !canRetry"
        color="neutral"
        variant="outline"
        size="sm"
        @click="emit('retry')"
      />
      <UButton
        v-if="error.paymentInProgress.orderUuid"
        :label="t('earlier_order')"
        :to="localePath({ name: 'checkout-success-uuid', params: { uuid: error.paymentInProgress.orderUuid } })"
        color="neutral"
        variant="link"
        size="sm"
      />
    </template>
  </ApiErrorAlert>
</template>

<i18n lang="yaml">
el:
  retry: Δοκιμή ξανά
  earlier_order: Προηγούμενη παραγγελία
en:
  retry: Try again
  earlier_order: Earlier order
</i18n>
