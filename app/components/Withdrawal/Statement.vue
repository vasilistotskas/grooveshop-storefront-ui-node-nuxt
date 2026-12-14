<script lang="ts" setup>
/**
 * The statement as Django recorded it: what was withdrawn, when, and where
 * its acknowledgement was emailed.
 */
defineProps<{
  statement: OrderWithdrawal
}>()

const { t, locale } = useStoreI18n('components/Withdrawal/Statement')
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
      <NuxtTime
        :datetime="statement.submittedAt"
        :locale="locale"
        day="numeric"
        month="long"
        year="numeric"
        hour="2-digit"
        minute="2-digit"
      />
    </p>
    <ul class="flex flex-col gap-1">
      <li
        v-for="line in statement.lines"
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
en:
  title: Your withdrawal statement was sent
  emailed: We emailed a confirmation to {email}.
  sent_at: "Sent:"
</i18n>
