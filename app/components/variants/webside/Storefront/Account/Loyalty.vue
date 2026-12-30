<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Account/Loyalty')
// Every account route rendered with the document title left at the
// store name, twice — 46 pages whose browser tab and history entry were
// indistinguishable. The `title` string was already here and simply
// never applied.
useHead({ title: () => t('title') })
</script>

<template>
  <WebsideAccountAreaPageWrapper
    class="
      flex flex-col gap-4
      md:mt-1 md:gap-8 md:p-0!
    "
  >
    <WebsidePageTitle
      :text="t('title')"
      class="md:mt-0"
    />

    <div class="grid gap-6">
      <!-- Loyalty Summary Card -->
      <WebsideLoyaltySummary />

      <LoyaltyReadingStreak />

      <WebsideLoyaltyReferral />

      <!-- Tier System Information -->
      <WebsideLoyaltyTierSystem />

      <!-- Transaction History -->
      <WebsideLoyaltyTransactions />
    </div>
  </WebsideAccountAreaPageWrapper>
</template>

<i18n lang="yaml">
el:
  title: Πρόγραμμα Επιβράβευσης
en:
  title: Rewards Programme
</i18n>
