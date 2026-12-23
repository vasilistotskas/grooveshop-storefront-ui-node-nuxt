<script lang="ts" setup>
/**
 * The refusal of the marketing email a store may send to its customers
 * without asking first (Law 3471/2006 art. 11(3)), in every design, beside
 * the field that collects the address: the checkout's and every sign-up
 * form's. Unticked, and ticked means NO: it is neither the newsletter's box
 * nor the cart reminder's, which ask for consent, and it changes neither: its
 * label opens with the refusal, because the next box asks for the opposite.
 * The tick goes with the order or the sign-up (`marketingOptOut`,
 * `marketing_opt_out`); the sign-up forms share it, and only a sign-up through
 * a provider, which leaves the site, keeps it in a cookie meanwhile
 * (`useMarketingOptOut`).
 */
const refused = defineModel<boolean>({ required: true })

const { t } = useStoreI18n('components/MarketingOptOut')
const stillSentId = useId()
</script>

<template>
  <UCheckbox
    v-model="refused"
    name="marketingOptOut"
    :label="t('refuse')"
    :aria-describedby="stillSentId"
  >
    <template #description>
      <span :id="stillSentId">{{ t('still_sent') }}</span>
    </template>
  </UCheckbox>
</template>

<i18n lang="yaml">
el:
  refuse: Δεν θέλω email για τις αγορές μου και παρόμοια προϊόντα.
  still_sent: Τα email για την πορεία μιας παραγγελίας, και όσα ζητήσω ξεχωριστά, συνεχίζουν να έρχονται.
en:
  refuse: I do not want emails about my purchases and similar products.
  still_sent: Emails about an order's progress, and emails I ask for separately, still arrive.
</i18n>
