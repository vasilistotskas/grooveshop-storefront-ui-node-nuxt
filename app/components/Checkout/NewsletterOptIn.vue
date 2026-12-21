<script lang="ts" setup>
import type { NewsletterConsent } from '~~/shared/i18n/newsletterConsent'

/**
 * The checkout's newsletter box, in every design: unticked until the
 * shopper ticks it, optional, and labelled with the store's consent
 * sentence (`useNewsletterOptIn`'s `consent`, the sentence Django keeps
 * as the proof), the way the sign-up form asks. The order is placed
 * whatever it says; the subscription is asked for once the order exists
 * (`useCheckoutSubmit`'s `onOrderCreated`).
 */
defineProps<{
  consent: NewsletterConsent
}>()

const wanted = defineModel<boolean>({ required: true })

const { t } = useStoreI18n('components/Checkout/NewsletterOptIn')
const localePath = useLocalePath()
</script>

<template>
  <UCheckbox
    v-model="wanted"
    name="newsletter"
  >
    <template #label>
      {{ consent.before }}<ULink
        :to="localePath('privacy-policy')"
        target="_blank"
        class="font-semibold text-accent"
      >{{ consent.privacy }}</ULink>{{ consent.after }}
      <span class="text-muted">{{ t('optional') }}</span>
    </template>
  </UCheckbox>
</template>

<i18n lang="yaml">
el:
  optional: Προαιρετικό.
en:
  optional: Optional.
</i18n>
