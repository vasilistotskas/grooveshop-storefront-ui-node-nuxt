<script lang="ts" setup>
import { checkoutReminderConsent } from '~~/shared/i18n/checkoutReminderConsent'

/**
 * The checkout's reminder box, in every design, beside the email field: a
 * guest's consent to be written to about the cart if no order follows.
 * Unticked until the shopper ticks it, and from then on ticked, after a
 * reload too, until they take it back; optional, and there only while the
 * store sends reminders. An account is reminded only once it completed a
 * purchase, whatever it subscribes to, so a signed-in shopper is never asked.
 *
 * The consent is for one address: a change of it unticks the box, and a line
 * under it says that the new one needs a tick of its own.
 */
const props = defineProps<{
  /** The email field's value. */
  email: string
  /** The line that asks for a new tick, in the design's own voice. */
  newTickText: string
}>()

const { t, locale } = useStoreI18n('components/Checkout/ReminderOptIn')
const { loggedIn } = useUserSession()
const { notify } = useApiError()
const store = useCheckoutReminderStore()

const reminders = useStorePreference('checkoutReminders')

const consent = computed(() => checkoutReminderConsent(locale.value))

function report(failure: CheckoutReminderFailure | null) {
  if (!failure) return
  notify('checkout:reminder', failure.error, { title: t(`failed.${failure.kind}`) })
}

// Pressing the box leaves the email field first, and a change of the address
// unticks the box before the click lands. The click is for the box as it was
// pressed: on a ticked one it asks to untick, never for a new consent.
let pressedTicked = false
function onPress() {
  pressedTicked = store.ticked
}
// A key acts on the box as it stands, whatever press never became a click.
function onKey() {
  pressedTicked = false
}

const wanted = computed({
  get: () => store.ticked,
  set: (value: boolean) => {
    void store.setTicked(value && !pressedTicked, props.email).then(report)
    pressedTicked = false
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
  <div
    v-if="!loggedIn && reminders"
    @pointerdown.capture="onPress"
    @keydown.capture="onKey"
  >
    <CheckoutConsentOptIn
      v-model="wanted"
      name="checkoutReminder"
      :consent="consent"
    />
    <p
      role="status"
      class="text-sm text-toned"
      :class="{ 'mt-1.5': store.needsNewTick }"
    >
      {{ store.needsNewTick ? newTickText : '' }}
    </p>
  </div>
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
