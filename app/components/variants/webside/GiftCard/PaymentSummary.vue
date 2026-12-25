<script lang="ts" setup>
/**
 * What the gift card page's pay button buys, right above it in both of its
 * places (the form and the card payment): the total, who gets the card once
 * an address is typed, and the terms notice, for the buyer to have before
 * the contract (art. 8(2) and 6(1)(h) of Directive 2011/83/EU).
 */
defineProps<{
  amount: number
  recipientEmail: string
  /** The legal texts that changed since the buyer was shown them. */
  changed?: readonly CheckoutLegalDocumentEnum[]
}>()

const { t } = useStoreI18n('components/variants/webside/GiftCard/PaymentSummary')
const { $i18n } = useNuxtApp()
</script>

<template>
  <div class="space-y-4">
    <dl class="space-y-1 text-sm">
      <div class="flex justify-between gap-4">
        <dt class="text-muted">
          {{ t('amount') }}
        </dt>
        <dd class="font-semibold">
          {{ $i18n.n(amount, 'currency') }}
        </dd>
      </div>
      <div
        v-if="recipientEmail"
        class="flex justify-between gap-4"
      >
        <dt class="text-muted">
          {{ t('recipient') }}
        </dt>
        <dd class="min-w-0 text-end wrap-anywhere">
          {{ recipientEmail }}
        </dd>
      </div>
    </dl>
    <WebsideCheckoutTermsNotice
      purchase="gift_card"
      :changed="changed"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  amount: Ποσό
  recipient: Παραλήπτης
en:
  amount: Amount
  recipient: Recipient
</i18n>
