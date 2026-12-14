<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/Withdrawal')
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

/** The band opposite whatever the layout ends on, as Contact paints its own. */
const surface = computed<'default' | 'muted'>(() =>
  brandSections.value.length % 2 === 0 ? 'default' : 'muted',
)
</script>

<template>
  <PageSectionsShell :sections="brandSections">
    <template #title>
      <UContainer
        v-if="!sectionsProvideHeading(brandSections)"
        class="pt-6"
      >
        <PageBreadcrumb />
      </UContainer>
    </template>
    <template #after>
      <PageSectionBand
        :surface="surface"
        padding="sm"
      >
        <div class="mx-auto flex w-full max-w-2xl flex-col gap-8">
          <header class="flex flex-col gap-2">
            <h1
              v-if="!sectionsProvideHeading(brandSections)"
              class="
                font-display text-[1.875rem]/[1.1] font-bold tracking-[-0.02em]
                text-highlighted
                lg:text-[2.25rem]/[1.1]
              "
            >
              {{ t('title') }}
            </h1>
            <p class="text-toned">
              {{ t('lead') }}
            </p>
            <p class="text-toned">
              {{ t('account_holders') }}
              <ULink
                :to="localePath('account-orders')"
                class="font-semibold text-highlighted underline"
              >
                {{ t('sign_in') }}
              </ULink>
            </p>
          </header>

          <WithdrawalFlow />
        </div>
      </PageSectionBand>
    </template>
  </PageSectionsShell>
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
