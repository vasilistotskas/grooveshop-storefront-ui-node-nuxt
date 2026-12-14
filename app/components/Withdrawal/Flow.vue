<script lang="ts" setup>
/**
 * The withdrawal function's steps (`useWithdrawal`), for every design: a
 * guest names the order first, a signed-in owner (`owner`) starts on its
 * lines.
 */
const props = defineProps<{
  owner?: WithdrawalOwner
}>()

/** Whether a call is in flight: a dialog holding the flow stays open. */
const busy = defineModel<boolean>('busy', { default: false })

const { t } = useStoreI18n('components/Withdrawal/Flow')
const localePath = useLocalePath()
const { step, order, eligibility, details, statement, pending, error, identify, review, back, confirm } = useWithdrawal(props.owner)

watch(pending, (value) => {
  busy.value = value
})

// A step replaces the control that had the focus: the next one starts there.
const frame = useTemplateRef<HTMLElement>('frame')
watch(step, async () => {
  await nextTick()
  frame.value?.focus()
})

// Django answers one 404 for a wrong email, an unknown number, an account's
// order and a period that is over, so a guest is also told where an
// account's order is withdrawn from.
const showAccountHint = computed(() => !props.owner && error.value?.code === 'withdrawal_not_available')
</script>

<template>
  <div
    ref="frame"
    tabindex="-1"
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
    <WithdrawalIdentify
      v-if="step === 'identify'"
      :pending="pending"
      @submit="identify"
    />
    <WithdrawalLines
      v-else-if="step === 'lines' && eligibility"
      :eligibility="eligibility"
      :initial="details"
      @review="review"
    />
    <WithdrawalConfirm
      v-else-if="step === 'confirm' && order && details"
      :order-id="order.orderId"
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
  error_title: Η δήλωση δεν προχώρησε
  account_hint: Έκανες την παραγγελία από λογαριασμό; Υπαναχωρείς από τη σελίδα της.
  sign_in: Συνδέσου
en:
  error_title: The statement did not go through
  account_hint: Did you order from an account? Withdraw from the order's own page.
  sign_in: Sign in
</i18n>
