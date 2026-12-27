<script lang="ts" setup>
import { zGiftCardWithdrawalStatusEnum } from '~~/shared/openapi/zod.gen'

/**
 * The statement as Django recorded it: what was withdrawn, when, and where
 * its acknowledgement was emailed. A gift card's says that the card is blocked
 * and what will be refunded or, sent again after staff closed it, how it ended.
 */
const props = defineProps<{
  statement: WithdrawalStatement
}>()

const { t, locale } = useStoreI18n('components/Withdrawal/Statement')
const { $i18n } = useNuxtApp()
const lines = computed(() => 'lines' in props.statement ? props.statement.lines : [])
const giftCard = computed(() => 'refundAmount' in props.statement ? props.statement : null)
</script>

<template>
  <div
    role="status"
    class="flex flex-col gap-4"
  >
    <UAlert
      color="success"
      variant="subtle"
      icon="i-lucide-circle-check"
      :title="t('title')"
      :description="t('emailed', { email: statement.email })"
    />
    <p class="text-sm text-muted">
      {{ t('sent_at') }}
      <ShopTime
        :datetime="statement.submittedAt"
        :locale="locale"
        day="numeric"
        month="long"
        year="numeric"
        hour="2-digit"
        minute="2-digit"
      />
    </p>
    <p v-if="giftCard">
      {{ giftCard.status === zGiftCardWithdrawalStatusEnum.enum.SUBMITTED
        ? t('gift_card_blocked', { amount: $i18n.n(giftCard.refundAmount, 'currency') })
        : giftCard.statusDisplay }}
    </p>
    <ul
      v-if="lines.length"
      class="flex flex-col gap-1"
    >
      <li
        v-for="line in lines"
        :key="line.item"
        class="font-semibold"
      >
        {{ line.quantity }} × {{ line.name }}
      </li>
    </ul>
  </div>
</template>

<i18n lang="yaml">
el:
  title: Η δήλωση υπαναχώρησης στάλθηκε
  emailed: Στείλαμε επιβεβαίωση με email στο {email}.
  sent_at: "Στάλθηκε:"
  gift_card_blocked: "Η δωροκάρτα δεσμεύτηκε και δεν μπορεί πια να χρησιμοποιηθεί. Θα σου επιστραφούν {amount}."
en:
  title: Your withdrawal statement was sent
  emailed: We emailed a confirmation to {email}.
  sent_at: "Sent:"
  gift_card_blocked: "The gift card is blocked and can no longer be used. You will be refunded {amount}."
</i18n>
