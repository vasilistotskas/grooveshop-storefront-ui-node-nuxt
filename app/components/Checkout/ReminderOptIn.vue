<script lang="ts" setup>
import { checkoutReminderConsent } from '~~/shared/i18n/checkoutReminderConsent'

/**
 * The checkout's reminder box, in every design, beside the email field: a
 * guest's consent to be written to about the cart if no order follows.
 * Unticked until the shopper ticks it, optional, and there only while the
 * store sends reminders. An account is reminded by its own purchases and
 * newsletter subscription, so a signed-in shopper is never asked.
 */
const props = defineProps<{
  /** The email field's value. */
  email: string
}>()

const { t, locale } = useStoreI18n('components/Checkout/ReminderOptIn')
const { loggedIn } = useUserSession()
const { notify } = useApiError()
const store = useCheckoutReminderStore()

// A store that sends no reminder, and an answer that did not come, draw no box.
const { data: reminders } = useLazyApi('/api/cart/checkout-reminder', {
  key: 'checkout-reminder-availability',
  enabled: computed(() => !loggedIn.value),
  dedupe: 'defer',
})

const consent = computed(() => checkoutReminderConsent(locale.value))

function report(failure: CheckoutReminderFailure | null) {
  if (!failure) return
  notify('checkout:reminder', failure.error, { title: t(`failed.${failure.kind}`) })
}

const wanted = computed({
  get: () => store.ticked,
  set: (value: boolean) => {
    void store.setTicked(value, props.email).then(report)
  },
})

// The step calls this on the email field's `change`, never on a keystroke.
defineExpose({
  commit: (email: string) => {
    void store.commit(email).then(report)
  },
})
</script>

<template>
  <CheckoutConsentOptIn
    v-if="!loggedIn && reminders?.available"
    v-model="wanted"
    name="checkoutReminder"
    :consent="consent"
  />
</template>

<i18n lang="yaml">
el:
  failed:
    save: Δεν αποθηκεύτηκε η υπενθύμιση
    withdraw: Δεν ακυρώθηκε η υπενθύμιση
en:
  failed:
    save: The reminder was not saved
    withdraw: The reminder was not cancelled
</i18n>
