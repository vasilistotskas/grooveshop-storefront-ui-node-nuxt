<script lang="ts" setup>
/**
 * Why the order was not placed, on the checkout page of every design. A
 * refusal for an earlier order of the cart that may already be paid
 * (`payment_in_progress`) also links that order, when this browser placed it,
 * and offers the retry once the time Django gave has passed.
 *
 * The retry button counts that time down. It is `aria-disabled`, not
 * `disabled`, so a screen reader can reach it and hear when it opens, and a
 * polite live region says the wait once and its end once, never every tick.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  error: CheckoutFailure | null
  /** Seconds until the order can be sent again. */
  retryWait: number
  /** The order can be placed from here: the payment step, with a total to accept. */
  canRetry: boolean
}>()

const emit = defineEmits<{
  retry: []
}>()

const { t } = useStoreI18n('components/Checkout/SubmitError')
const localePath = useLocalePath()

const locked = computed(() => props.retryWait > 0 || !props.canRetry)

const announcement = computed(() => {
  const refusal = props.error?.paymentInProgress
  if (!refusal) return ''
  if (props.retryWait > 0) return t('opens_in', { seconds: refusal.retryAfterSeconds })
  return props.canRetry ? t('open') : ''
})

function onRetry() {
  if (!locked.value) emit('retry')
}
</script>

<template>
  <ApiErrorAlert
    v-bind="$attrs"
    :error="error"
  >
    <template v-if="error?.paymentInProgress" #actions>
      <UButton
        :label="retryWait > 0 ? t('retry_in', { time: formatCountdown(retryWait) }) : t('retry')"
        :aria-disabled="locked"
        :class="{ 'cursor-not-allowed opacity-75': locked }"
        color="neutral"
        variant="outline"
        size="sm"
        @click="onRetry"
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
  <span
    role="status"
    data-testid="checkout-retry-status"
    class="sr-only"
  >{{ announcement }}</span>
</template>

<i18n lang="yaml">
el:
  retry: Δοκιμή ξανά
  retry_in: Δοκιμή ξανά σε {time}
  opens_in: Η παραγγελία μπορεί να σταλεί ξανά σε {seconds} δευτερόλεπτα.
  open: Η παραγγελία μπορεί να σταλεί ξανά τώρα.
  earlier_order: Προηγούμενη παραγγελία
en:
  retry: Try again
  retry_in: Try again in {time}
  opens_in: The order can be sent again in {seconds} seconds.
  open: The order can be sent again now.
  earlier_order: Earlier order
</i18n>
