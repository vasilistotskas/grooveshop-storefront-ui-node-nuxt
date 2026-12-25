<script lang="ts" setup>
/**
 * Step two: the statement as it will be sent, and the button that sends it.
 * The button's words are the law's (art. 11a(3) of Directive 2011/83/EU), so
 * they are the platform's locked text.
 */
defineProps<{
  orderId: number
  /** Where the acknowledgement of receipt will be sent. */
  email: string
  details: WithdrawalDetails
  pending: boolean
}>()

const emit = defineEmits<{
  confirm: []
  back: []
}>()

const { t } = useStoreI18n('components/Withdrawal/Confirm')
const { $i18n } = useNuxtApp()
</script>

<template>
  <div class="flex flex-col gap-5">
    <dl class="flex flex-col gap-3">
      <div>
        <dt class="text-sm text-muted">
          {{ t('order') }}
        </dt>
        <dd class="font-semibold">
          #{{ orderId }}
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
      <div>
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
      {{ t('acknowledgement', { email }) }}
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
        color="neutral"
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
  full_name: Ονοματεπώνυμο
  items: Προϊόντα
  reason: Αιτία
  acknowledgement: Θα σας στείλουμε βεβαίωση παραλαβής στο {email}.
  back: Πίσω
en:
  order: Order
  full_name: Full name
  items: Items
  reason: Reason
  acknowledgement: We will send an acknowledgment of receipt to {email}.
  back: Back
</i18n>
