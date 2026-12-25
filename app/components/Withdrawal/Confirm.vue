<script lang="ts" setup>
/**
 * Step two: the statement as it will be sent, and the button that sends it.
 * The button's words are the law's (art. 11a(3) of Directive 2011/83/EU), so
 * they are the platform's locked text.
 */
const props = defineProps<{
  subject: WithdrawalSubject
  offer: WithdrawalOffer
  /** Where the acknowledgement of receipt will be sent; `null` when only Django knows (a gift card bought signed in). */
  email: string | null
  details: WithdrawalDetails
  pending: boolean
}>()

const emit = defineEmits<{
  confirm: []
  back: []
}>()

const { t } = useStoreI18n('components/Withdrawal/Confirm')
const { $i18n } = useNuxtApp()
const refund = computed(() => 'refundAmount' in props.offer ? props.offer.refundAmount : null)
</script>

<template>
  <div class="flex flex-col gap-5">
    <dl class="flex flex-col gap-3">
      <div>
        <dt class="text-sm text-muted">
          {{ subject.kind === 'gift_card' ? t('gift_card') : t('order') }}
        </dt>
        <dd class="font-semibold">
          #{{ subject.number }}
        </dd>
      </div>
      <div>
        <dt class="text-sm text-muted">
          {{ t('full_name') }}
        </dt>
        <dd class="font-semibold">
          {{ details.fullName }}
        </dd>
      </div>
      <div v-if="refund !== null">
        <dt class="text-sm text-muted">
          {{ t('refund') }}
        </dt>
        <dd class="font-semibold">
          {{ $i18n.n(refund, 'currency') }}
        </dd>
      </div>
      <div v-if="details.lines.length">
        <dt class="text-sm text-muted">
          {{ t('items') }}
        </dt>
        <dd>
          <ul class="flex flex-col gap-1">
            <li
              v-for="line in details.lines"
              :key="line.item"
              class="font-semibold"
            >
              {{ line.quantity }} × {{ line.name }}
            </li>
          </ul>
        </dd>
      </div>
      <div v-if="details.reason">
        <dt class="text-sm text-muted">
          {{ t('reason') }}
        </dt>
        <dd class="whitespace-pre-line">
          {{ details.reason }}
        </dd>
      </div>
    </dl>
    <p class="text-sm text-muted">
      {{ email === null ? t('acknowledgement_purchase_email') : t('acknowledgement', { email }) }}
    </p>
    <div
      class="
        flex flex-col-reverse gap-2
        sm:flex-row sm:justify-end
      "
    >
      <UButton
        :label="t('back')"
        :disabled="pending"
        color="neutral"
        variant="outline"
        size="lg"
        class="justify-center"
        @click="() => emit('back')"
      />
      <UButton
        :label="$i18n.t('withdrawal.confirm')"
        :loading="pending"
        :disabled="pending"
        size="lg"
        class="justify-center"
        @click="() => emit('confirm')"
      />
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  order: Παραγγελία
  gift_card: Αγορά δωροκάρτας
  refund: Προς επιστροφή
  full_name: Ονοματεπώνυμο
  items: Προϊόντα
  reason: Αιτία
  acknowledgement: Θα σας στείλουμε βεβαίωση παραλαβής στο {email}.
  acknowledgement_purchase_email: Θα σας στείλουμε βεβαίωση παραλαβής στο email με το οποίο έγινε η αγορά.
  back: Πίσω
en:
  order: Order
  gift_card: Gift card purchase
  refund: To be refunded
  full_name: Full name
  items: Items
  reason: Reason
  acknowledgement: We will send an acknowledgment of receipt to {email}.
  acknowledgement_purchase_email: We will send an acknowledgment of receipt to the email the purchase was made with.
  back: Back
</i18n>
