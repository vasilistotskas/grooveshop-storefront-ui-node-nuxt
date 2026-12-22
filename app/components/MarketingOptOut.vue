<script lang="ts" setup>
/**
 * The refusal of the marketing email a store may send to its customers
 * without asking first (Law 3471/2006 art. 11(3)), in every design, beside
 * the field that collects the address: the checkout's and every sign-up
 * form's. Unticked, and ticked means NO: it is neither the newsletter's box
 * nor the cart reminder's, which ask for consent, and it changes neither.
 * The tick goes with the order or the sign-up (`marketingOptOut`,
 * `marketing_opt_out`) and is kept nowhere else.
 */
const refused = defineModel<boolean>({ required: true })

const { t } = useStoreI18n('components/MarketingOptOut')
</script>

<template>
  <UCheckbox
    v-model="refused"
    name="marketingOptOut"
  >
    <template #label>
      {{ t('notice') }}
      <span class="text-muted">{{ t('order_emails') }}</span>
    </template>
  </UCheckbox>
</template>

<i18n lang="yaml">
el:
  notice: Το κατάστημα μπορεί να σου στείλει email για τις αγορές σου και παρόμοια προϊόντα. Τσέκαρε εδώ αν δεν το θέλεις.
  order_emails: Τα email για την πορεία μιας παραγγελίας σου έρχονται πάντα.
en:
  notice: The store may email you about your purchases and similar products. Tick here if you do not want this.
  order_emails: You always get the emails about an order's progress.
</i18n>
