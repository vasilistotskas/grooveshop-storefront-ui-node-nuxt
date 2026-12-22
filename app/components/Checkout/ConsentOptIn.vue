<script lang="ts" setup>
import type { ConsentSentence } from '~~/shared/i18n/consentSentence'

/**
 * A consent box of the checkout, in every design: the newsletter's and the
 * cart reminder's. Unticked until the shopper ticks it, optional, and
 * labelled with the consent sentence Django keeps as the proof, its
 * privacy-policy link opening apart from the checkout. The order is placed
 * whatever it says.
 */
defineProps<{
  consent: ConsentSentence
  /** The box's form name. */
  name: string
}>()

const wanted = defineModel<boolean>({ required: true })

const { t } = useStoreI18n('components/Checkout/ConsentOptIn')
const localePath = useLocalePath()
</script>

<template>
  <UCheckbox
    v-model="wanted"
    :name="name"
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
