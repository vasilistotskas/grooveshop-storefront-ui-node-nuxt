<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/Withdrawal')
const localePath = useLocalePath()
// A store without customer accounts serves every order as a guest's: no
// sign-in to point at.
const customerAccounts = useStoreFeature('customerAccounts')

// The withdrawal page's anchor (`usePageAnchor`): the function itself, on every store.
// Asked before the head is written: drawn on another page it fails here, and leaves that page its title.
const { position, heading } = usePageAnchor()

useSeoMeta({
  title: t('title'),
})
useHead({
  title: t('title'),
})

/** The surface opposite the band it follows, as Contact paints its own. */
const surface = computed<'default' | 'muted'>(() =>
  position.value % 2 === 0 ? 'default' : 'muted',
)
</script>

<template>
  <PageSectionBand
    :surface="surface"
    padding="sm"
  >
    <div class="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <header class="flex flex-col gap-2">
        <component
          :is="heading"
          v-if="heading"
          class="
            font-display text-[1.875rem]/[1.1] font-bold tracking-[-0.02em]
            text-highlighted
            lg:text-[2.25rem]/[1.1]
          "
        >
          {{ t('title') }}
        </component>
        <p class="text-toned">
          {{ t('lead') }}
        </p>
        <p
          v-if="customerAccounts"
          class="text-toned"
        >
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

<i18n lang="yaml">
el:
  title: Υπαναχώρηση από τη σύμβαση
  lead: Δήλωσε ότι υπαναχωρείς από μια αγορά σου. Θα λάβεις επιβεβαίωση με email.
  account_holders: Έκανες την παραγγελία από λογαριασμό; Συνδέσου και υπαναχώρησε από τη σελίδα της παραγγελίας.
  sign_in: Σύνδεση
en:
  title: Withdraw from the contract
  lead: Tell us you are withdrawing from one of your purchases. We will email you a confirmation.
  account_holders: Did you order with an account? Sign in and withdraw from the order's page.
  sign_in: Sign in
</i18n>
