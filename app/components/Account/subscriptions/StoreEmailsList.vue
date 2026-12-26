<script setup lang="ts">
/**
 * "Store emails": the marketing emails the store sends without a topic
 * subscription, one switch each, and apart from them whether it may pick who
 * gets a newsletter by what they bought (`useEmailPreferences`). A store that
 * offers neither shows nothing.
 */
const { t } = useStoreI18n('components/Account/subscriptions/StoreEmailsList')

const { groups, error, refresh, saving, setEnabled } = useEmailPreferences()

const headingId = useId()
</script>

<template>
  <AccountLoadError
    v-if="error"
    :message="t('error')"
    @retry="refresh"
  />

  <template v-else>
    <section
      v-for="group in groups"
      :key="group.name"
      :aria-labelledby="`${headingId}-${group.name}`"
      class="
        rounded-[1.25rem] bg-default p-5 ring ring-default
        sm:p-6
      "
    >
      <h2
        :id="`${headingId}-${group.name}`"
        class="text-xs font-semibold tracking-wider text-toned uppercase"
      >
        {{ t(`${group.name}.title`) }}
      </h2>
      <p class="mt-1 text-sm text-toned">
        {{ t(`${group.name}.lead`) }}
      </p>

      <div class="mt-1 divide-y divide-default">
        <div
          v-for="type in group.types"
          :key="type.key"
          class="flex items-center justify-between gap-4 py-4"
        >
          <h3 class="font-semibold text-highlighted">
            {{ type.title }}
          </h3>
          <USwitch
            :model-value="type.enabled"
            :loading="saving === type.key"
            :disabled="saving !== null"
            :aria-label="type.title"
            color="secondary"
            @update:model-value="(enabled: boolean) => setEnabled(type.key, enabled)"
          />
        </div>
      </div>
    </section>
  </template>
</template>

<i18n lang="yaml">
el:
  emails:
    title: Email του καταστήματος
    lead: Email που στέλνει το κατάστημα χωρίς συνδρομή σε θέμα. Αν διαγράφηκες από έναν σύνδεσμο σε email, μπορείς να τα ενεργοποιήσεις ξανά εδώ.
  by_purchases:
    title: Newsletter και αγορές
    lead: Το κατάστημα μπορεί να στέλνει ένα newsletter μόνο σε ορισμένους συνδρομητές, ανάλογα με το τι έχουν αγοράσει. Αν απενεργοποιήσεις αυτή την επιλογή, δεν θα σε επιλέγει πια με βάση τις αγορές σου. Όσο είσαι συνδρομητής, θα λαμβάνεις κανονικά τα υπόλοιπα newsletter.
  error: Δεν μπορέσαμε να φορτώσουμε τα email του καταστήματος.
en:
  emails:
    title: Store emails
    lead: Emails the store sends without a topic subscription. If you unsubscribed from a link in an email, you can turn them back on here.
  by_purchases:
    title: Newsletters and your purchases
    lead: The store may send a newsletter to some subscribers only, depending on what they have bought. If you turn this off, it will no longer pick you based on your purchases. As long as you are subscribed, you will still get its other newsletters.
  error: We could not load the store emails.
</i18n>
