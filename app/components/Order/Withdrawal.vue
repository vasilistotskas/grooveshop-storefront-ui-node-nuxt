<script lang="ts" setup>
/**
 * The withdrawal function on an account's order page (art. 11a of Directive
 * 2011/83/EU): the entry button while something on the order can still be
 * withdrawn from, which opens the flow in a dialog, and the statements
 * already sent. Django answers 404 where nothing is open, so an order with
 * no statement then draws nothing; any other failed read says so, since
 * the button may not be missing for a reason the shopper cannot see.
 *
 * One component for every design.
 */
const props = defineProps<{
  order: OrderDetail
}>()

const { t, locale } = useStoreI18n('components/Order/Withdrawal')

// The shopper's own, below the fold: read in the browser. A status change
// (a cancellation on this page) changes what is open.
const options = { server: false, watch: [() => props.order.status] }
const eligibilityRead = useLazyApi<OrderWithdrawalEligibility>(
  `/api/orders/${props.order.id}/withdrawal-eligibility`,
  { ...options, key: `order-withdrawal-eligibility:${props.order.id}` },
)
const statementsRead = useLazyApi<OrderWithdrawal[]>(
  `/api/orders/${props.order.id}/withdrawals`,
  { ...options, key: `order-withdrawals:${props.order.id}` },
)

const eligibility = computed(() => eligibilityRead.data.value)
const statements = computed(() => statementsRead.data.value ?? [])

const failure = computed(() =>
  [eligibilityRead.error.value, statementsRead.error.value]
    .filter(cause => !!cause)
    .map(cause => describeApiError(cause))
    .find(described => described.status !== 404) ?? null,
)

function refresh() {
  eligibilityRead.refresh()
  statementsRead.refresh()
}

const open = ref(false)
/** A statement is being sent: the dialog stays until it has an answer. */
const busy = ref(false)

// Read again once the dialog closes: what was just withdrawn is no longer
// open and is now listed.
watch(open, (value) => {
  if (!value) refresh()
})
</script>

<template>
  <div
    v-if="eligibility || statements.length || failure"
    class="flex flex-col gap-4"
  >
    <div
      v-if="failure"
      class="flex flex-col items-start gap-3"
    >
      <ApiErrorAlert
        :error="failure"
        :title="t('error_title')"
      />
      <UButton
        :label="t('retry')"
        color="neutral"
        variant="outline"
        size="sm"
        @click="() => { refresh() }"
      />
    </div>

    <UButton
      v-if="eligibility"
      :label="$t('withdrawal.entry')"
      icon="i-lucide-undo-2"
      color="neutral"
      variant="outline"
      class="max-w-full self-start"
      :ui="{ label: 'whitespace-normal' }"
      @click="() => { open = true }"
    />

    <section
      v-if="statements.length"
      class="flex flex-col gap-3"
    >
      <h2 class="font-semibold text-highlighted">
        {{ t('statements') }}
      </h2>
      <ul class="flex flex-col divide-y divide-default">
        <li
          v-for="statement in statements"
          :key="statement.id"
          class="flex flex-col gap-1 py-3 text-sm"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <ShopTime
              :datetime="statement.submittedAt"
              :locale="locale"
              day="numeric"
              month="long"
              year="numeric"
              hour="2-digit"
              minute="2-digit"
              class="text-muted"
            />
            <UBadge
              :label="statement.statusDisplay"
              color="neutral"
              variant="subtle"
            />
          </div>
          <ul>
            <li
              v-for="line in statement.lines"
              :key="line.item"
              class="text-highlighted"
            >
              {{ line.quantity }} × {{ line.name }}
            </li>
          </ul>
        </li>
      </ul>
    </section>

    <UModal
      v-model:open="open"
      :title="t('title')"
      :description="t('order', { id: order.id })"
      :dismissible="!busy"
      :close="{ disabled: busy }"
      :ui="{ ...DIALOG_UI,
             content: `
               ${DIALOG_UI.content}
               max-w-lg
             ` }"
    >
      <template #body>
        <WithdrawalFlow
          v-if="eligibility"
          v-model:busy="busy"
          :owner="{ orderId: order.id, email: order.email, eligibility }"
        />
      </template>
    </UModal>
  </div>
</template>

<i18n lang="yaml">
el:
  title: Υπαναχώρηση από τη σύμβαση
  order: "Παραγγελία #{id}"
  statements: Δηλώσεις υπαναχώρησης
  error_title: Δεν φορτώσαμε την υπαναχώρηση
  retry: Δοκίμασε ξανά
en:
  title: Withdraw from the contract
  order: "Order #{id}"
  statements: Withdrawal statements
  error_title: We could not load the withdrawal options
  retry: Try again
</i18n>
