<script lang="ts" setup>
/**
 * What a shopper who ordered, and may have paid, is shown when the answer
 * about it did not come in time: that it is still being checked, never that
 * the payment failed or the order was not found, which nobody has said. «Check
 * again» loads `again` anew, and is not there with nothing to ask about. It names
 * the document too, over the title of the page it stands in for. Every design
 * draws it.
 */
defineProps<{
  /** The address that asks again. */
  again?: string
}>()

const { t } = useStoreI18n('components/Checkout/StillChecking')

useHead({ title: () => t('title') })
</script>

<template>
  <CheckoutNotice
    icon="i-lucide-clock"
    :title="t('title')"
    :lead="t('lead')"
  >
    <UButton
      v-if="again"
      :label="t('again')"
      :to="again"
      external
      icon="i-lucide-refresh-cw"
      color="neutral"
      size="lg"
    />
  </CheckoutNotice>
</template>

<i18n lang="yaml">
el:
  title: Ελέγχουμε ακόμα την παραγγελία σου
  lead: Η απάντηση αργεί περισσότερο από το συνηθισμένο. Αν πλήρωσες, μην πληρώσεις και μην παραγγείλεις ξανά. Θα λάβεις email μόλις επιβεβαιωθεί η πληρωμή.
  again: Έλεγχος ξανά
en:
  title: We are still checking your order
  lead: The answer is taking longer than usual. If you paid, do not pay or order again. You will get an email as soon as the payment is confirmed.
  again: Check again
</i18n>
