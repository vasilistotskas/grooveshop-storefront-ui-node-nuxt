<script lang="ts" setup>
/**
 * The withdrawal function's steps (`useWithdrawal`), for every design: on
 * the withdrawal page the shopper names an order or a gift card purchase
 * first, on an account's order page its owner (`owner`) starts on the lines.
 */
const props = defineProps<{
  owner?: WithdrawalOwner
}>()

/** Whether a call is in flight: a dialog holding the flow stays open. */
const busy = defineModel<boolean>('busy', { default: false })

const { t } = useStoreI18n('components/Withdrawal/Flow')
const localePath = useLocalePath()
const customerAccounts = useStoreFeature('customerAccounts')
const { loggedIn } = useUserSession()
const { signIn } = useAuthLinks()
const { step, subject, acknowledgementEmail, offer, details, statement, pending, error, identify, review, back, confirm } = useWithdrawal(props.owner)

/** What the first step asks about: an order's number and a gift card purchase's are different numbers, so the shopper says which. */
const kind = ref<PurchaseKind>('order')
watch(kind, () => {
  // What was refused is no longer asked for.
  error.value = null
})

const stepName = computed(() => step.value === 'lines' && kind.value === 'gift_card' ? t('step.gift_card') : t(`step.${step.value}`))

watch(pending, (value) => {
  busy.value = value
})

// A step replaces the control that had the focus: the next one starts
// there, on a group named after the step, which is what a screen reader
// announces when the focus lands.
const frame = useTemplateRef<HTMLElement>('frame')
watch(step, async () => {
  await nextTick()
  frame.value?.focus()
})

// Django answers one 404 for a wrong email, an unknown number, an account's
// purchase and a period that is over, so the shopper is also told what to
// check, and where an account's purchase is withdrawn from, on a store that
// has accounts. A gift card bought with an account opens only without the
// email, so its signed-in buyer is told to leave it empty.
const notFound = computed(() => !props.owner && error.value?.code === 'withdrawal_not_available')
const showAccountHint = computed(() => notFound.value && kind.value === 'order' && customerAccounts.value)
const showGiftCardHint = computed(() => notFound.value && kind.value === 'gift_card')
</script>

<template>
  <div
    ref="frame"
    tabindex="-1"
    role="group"
    :aria-label="stepName"
    class="flex flex-col gap-4 outline-none"
  >
    <ApiErrorAlert
      :error="error"
      :title="t('error_title')"
    />
    <p
      v-if="showAccountHint"
      class="text-sm"
    >
      {{ t('account_hint') }}
      <ULink
        :to="localePath('account-orders')"
        class="font-medium underline"
      >
        {{ t('sign_in') }}
      </ULink>
    </p>
    <p
      v-if="showGiftCardHint"
      class="text-sm"
    >
      {{ loggedIn ? t('gift_card_check_signed_in') : t('gift_card_check') }}
      {{ t('gift_card_conditions') }}
      <template v-if="customerAccounts && !loggedIn">
        {{ t('gift_card_account_hint') }}
        <ULink
          :to="localePath(signIn)"
          class="font-medium underline"
        >
          {{ t('sign_in') }}
        </ULink>
      </template>
    </p>
    <WithdrawalIdentify
      v-if="step === 'identify'"
      v-model:kind="kind"
      :pending="pending"
      @submit="identify"
    />
    <WithdrawalLines
      v-else-if="step === 'lines' && offer"
      :offer="offer"
      :initial="details"
      @review="review"
    />
    <WithdrawalConfirm
      v-else-if="step === 'confirm' && subject && offer && details"
      :subject="subject"
      :offer="offer"
      :email="acknowledgementEmail"
      :details="details"
      :pending="pending"
      @confirm="confirm"
      @back="back"
    />
    <WithdrawalStatement
      v-else-if="step === 'done' && statement"
      :statement="statement"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  step:
    identify: Στοιχεία αγοράς
    lines: Από τι υπαναχωρείς
    gift_card: Η δήλωσή σου
    confirm: Έλεγχος και επιβεβαίωση
    done: Η δήλωση υπαναχώρησης στάλθηκε
  error_title: Η δήλωση δεν προχώρησε
  account_hint: Έκανες την παραγγελία από λογαριασμό; Υπαναχωρείς από τη σελίδα της.
  gift_card_check: Έλεγξε τον αριθμό και το email στην απόδειξη της αγοράς.
  gift_card_check_signed_in: Έλεγξε τον αριθμό στην απόδειξη της αγοράς. Αν αγόρασες τη δωροκάρτα με τον λογαριασμό σου, άφησε το email κενό. Αν την αγόρασες χωρίς σύνδεση, γράψε το email της απόδειξης.
  gift_card_conditions: Υπαναχωρεί μόνο όποιος αγόρασε τη δωροκάρτα, μέσα στην προθεσμία, όσο έχει υπόλοιπο και αν δεν έχει στείλει ήδη δήλωση.
  gift_card_account_hint: Έκανες την αγορά από λογαριασμό;
  sign_in: Συνδέσου
en:
  step:
    identify: Your purchase
    lines: What you withdraw from
    gift_card: Your statement
    confirm: Review and confirm
    done: Your withdrawal statement was sent
  error_title: The statement did not go through
  account_hint: Did you order from an account? Withdraw from the order's own page.
  gift_card_check: Check the number and the email on the purchase's receipt.
  gift_card_check_signed_in: Check the number on the purchase's receipt. If you bought the gift card with your account, leave the email empty. If you bought it signed out, enter the email of the receipt.
  gift_card_conditions: Only the buyer of the gift card can withdraw, within the period, while the card has value left and if no statement was already sent.
  gift_card_account_hint: Did you buy it from an account?
  sign_in: Sign in
</i18n>
