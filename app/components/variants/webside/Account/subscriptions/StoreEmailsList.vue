<script setup lang="ts">
/**
 * webside's "Store emails": the marketing emails the store sends without a
 * topic subscription, one card each, and apart from them whether it may pick
 * who gets a newsletter by what they bought (`useEmailPreferences`). A store
 * that offers neither shows nothing.
 */
const { t } = useStoreI18n('components/variants/webside/Account/subscriptions/StoreEmailsList')

const { groups, error, saving, setEnabled } = useEmailPreferences()
</script>

<template>
  <UAlert
    v-if="error"
    color="error"
    variant="soft"
    icon="i-heroicons-exclamation-triangle"
    :title="t('error.title')"
    :description="t('error.description')"
  />

  <template v-else>
    <div
      v-for="group in groups"
      :key="group.name"
      class="space-y-4"
    >
      <div class="flex items-center gap-3">
        <UIcon
          :name="group.name === 'emails' ? 'i-heroicons-envelope' : 'i-heroicons-shopping-bag'"
          class="size-6 shrink-0 text-primary"
        />
        <h3 class="text-lg font-semibold text-default">
          {{ t(`${group.name}.title`) }}
        </h3>
        <UBadge
          v-if="group.name === 'emails'"
          variant="soft"
          color="neutral"
          size="sm"
        >
          {{ group.types.length }}
        </UBadge>
      </div>
      <p class="text-sm text-muted">
        {{ t(`${group.name}.description`) }}
      </p>

      <div
        class="
          grid grid-cols-1 gap-4
          md:grid-cols-2
          lg:grid-cols-3
        "
      >
        <UCard
          v-for="type in group.types"
          :key="type.key"
          variant="subtle"
          class="h-full"
        >
          <div class="flex items-center justify-between gap-4">
            <h4
              class="min-w-0 text-base font-semibold wrap-anywhere text-default"
            >
              {{ type.title }}
            </h4>
            <USwitch
              :model-value="type.enabled"
              :loading="saving === type.key"
              :disabled="saving !== null"
              :aria-label="type.title"
              color="success"
              size="md"
              @update:model-value="(enabled: boolean) => setEnabled(type.key, enabled)"
            />
          </div>
        </UCard>
      </div>
    </div>
  </template>
</template>

<i18n lang="yaml">
el:
  emails:
    title: Email του καταστήματος
    description: Email που στέλνει το κατάστημα χωρίς συνδρομή σε θέμα. Αν διαγραφήκατε από έναν σύνδεσμο σε email, μπορείτε να τα ενεργοποιήσετε ξανά εδώ.
  by_purchases:
    title: Newsletter και αγορές
    description: Το κατάστημα μπορεί να στέλνει ένα newsletter μόνο σε ορισμένους συνδρομητές, ανάλογα με το τι έχουν αγοράσει. Αν απενεργοποιήσετε αυτή την επιλογή, δεν θα σας επιλέγει πια με βάση τις αγορές σας. Όσο είστε συνδρομητής, θα λαμβάνετε κανονικά τα υπόλοιπα newsletter.
  error:
    title: Σφάλμα φόρτωσης
    description: Δεν ήταν δυνατή η φόρτωση των email του καταστήματος. Παρακαλώ δοκιμάστε ξανά.
en:
  emails:
    title: Store emails
    description: Emails the store sends without a topic subscription. If you unsubscribed from a link in an email, you can turn them back on here.
  by_purchases:
    title: Newsletters and your purchases
    description: The store may send a newsletter to some subscribers only, depending on what they have bought. If you turn this off, it will no longer pick you based on your purchases. As long as you are subscribed, you will still get its other newsletters.
  error:
    title: Could not load
    description: We could not load the store emails. Please try again.
</i18n>
