<script lang="ts" setup>
/**
 * Whether and how reviews come from people who bought the product (Directive
 * 2005/29/EC art. 7(6); ν. 2251/1994 art. 9ε(6)): every published review was
 * approved by the store, and only the badged ones are from a buyer
 * (`isVerifiedPurchase`). Under the heading of the reviews, and beside the
 * stars of a product page that shows no reviews. The sentence is locked
 * (`shared/constants/lockedTexts.ts`).
 */
const { t } = useStoreI18n('components/Product/Reviews/Origin')
</script>

<template>
  <p
    class="text-sm text-toned"
    data-testid="review-origin"
  >
    {{ t('origin') }}
  </p>
</template>

<i18n lang="yaml">
el:
  origin: "Κάθε κριτική ελέγχεται από το κατάστημα πριν δημοσιευτεί. Όποια έχει την ένδειξη «Επαληθευμένη αγορά» είναι από πελάτη που αγόρασε και παρέλαβε το προϊόν από εμάς· για τις υπόλοιπες δεν το έχουμε επιβεβαιώσει."
en:
  origin: 'The store checks every review before publishing it. A review marked "Verified purchase" is from a customer who bought and received the product from us; for the others we have not confirmed this.'
</i18n>
