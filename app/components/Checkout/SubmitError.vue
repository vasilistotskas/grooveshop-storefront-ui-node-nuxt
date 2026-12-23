<script lang="ts" setup>
/**
 * Why the order was not placed, on the checkout page of every design. A
 * refusal for an earlier order of the cart that may already be paid
 * (`payment_in_progress`) also offers the retry once the time Django gave has
 * passed, and links the earlier order when there is one to open. Django's
 * answer names none, so the link is to the order this browser placed, only
 * once Django confirms that it still waits to be paid (`readUnpaidOrder`, the
 * check of the reminder above it).
 *
 * The retry button counts that time down, below the alert and not in it: an
 * alert is read out whole whenever its text changes. It is `aria-disabled`,
 * not `disabled`, so a screen reader can reach it and hear when it opens, and
 * a polite live region says the wait once and its end once, never every tick.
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

const { t, locale } = useStoreI18n('components/Checkout/SubmitError')
const localePath = useLocalePath()
const { user } = useUserSession()

const locked = computed(() => props.retryWait > 0 || !props.canRetry)

const announcement = computed(() => {
  const refusal = props.error?.paymentInProgress
  if (!refusal) return ''
  if (props.retryWait > 0) return t('opens_in', { seconds: refusal.retryAfterSeconds })
  return props.canRetry ? t('open') : ''
})

const earlierOrder = ref<OrderDetail | null>(null)
watch(() => props.error?.paymentInProgress, async (refusal) => {
  earlierOrder.value = null
  if (!refusal) return
  const found = await readUnpaidOrder(locale.value)
  // An answer for a refusal the shopper has moved on from says nothing now.
  if (props.error?.paymentInProgress === refusal) earlierOrder.value = found
}, { immediate: true })

function onRetry() {
  if (!locked.value) emit('retry')
}
</script>

<template>
  <div v-if="error" v-bind="$attrs" class="flex flex-col gap-3">
    <ApiErrorAlert :error="error" />
    <div v-if="error.paymentInProgress" class="flex flex-wrap gap-2">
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
        v-if="earlierOrder"
        :label="t('earlier_order')"
        :to="localePath(orderPageLocation(earlierOrder, user?.id))"
        color="neutral"
        variant="link"
        size="sm"
      />
    </div>
  </div>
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
