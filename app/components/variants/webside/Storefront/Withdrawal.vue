<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Withdrawal')
const localePath = useLocalePath()

useSeoMeta({
  title: t('title'),
})
useHead({
  title: t('title'),
})

// Optional per-tenant branded band above the form — sections from the
// published 'withdrawal' builder page. Fallback is EMPTY: the form alone.
const { sections: brandSections } = await useBuilderPage('withdrawal')
</script>

<template>
  <WebsidePageSectionsShell :sections="brandSections">
    <template #title>
      <WebsidePageBreadcrumb />
    </template>
    <template #after>
      <div class="mx-auto w-full max-w-2xl">
        <WebsidePageTitle
          v-if="!sectionsProvideHeading(brandSections)"
          :text="t('title')"
          class="mb-4 text-center capitalize"
        />

        <!-- The frame of webside's contact form. -->
        <div
          class="
            container mx-auto
            sm:p-6
            lg:px-8
          "
        >
          <div class="mx-auto flex max-w-xl flex-col gap-4">
            <div class="flex flex-col gap-2 text-sm text-muted">
              <p>{{ t('lead') }}</p>
              <p>
                {{ t('account_holders') }}
                <ULink
                  :to="localePath('account-orders')"
                  class="font-medium text-default underline"
                >
                  {{ t('sign_in') }}
                </ULink>
              </p>
            </div>
            <UCard class="shadow-lg">
              <WithdrawalFlow />
            </UCard>
          </div>
        </div>
      </div>
    </template>
  </WebsidePageSectionsShell>
</template>

<i18n lang="yaml">
el:
  title: Υπαναχώρηση από τη σύμβαση
  lead: Δήλωσε ότι υπαναχωρείς από παραγγελία που έκανες ως επισκέπτης. Θα λάβεις επιβεβαίωση με email.
  account_holders: Έκανες την παραγγελία από λογαριασμό; Συνδέσου και υπαναχώρησε από τη σελίδα της παραγγελίας.
  sign_in: Σύνδεση
en:
  title: Withdraw from the contract
  lead: Tell us you are withdrawing from an order you placed as a guest. We will email you a confirmation.
  account_holders: Did you order with an account? Sign in and withdraw from the order's page.
  sign_in: Sign in
</i18n>
