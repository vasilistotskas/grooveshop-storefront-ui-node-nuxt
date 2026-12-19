<script lang="ts" setup>
/**
 * The checkout's terms notice: states that placing the order accepts the
 * terms of use and points to the privacy policy (information under art. 13
 * GDPR, not a term to accept), each linked in a new tab so the cart and the
 * filled-in form stay where they are.
 * It also gives the withdrawal information a shopper gets before the
 * contract (art. 6(1)(h) and (i) of Directive 2011/83/EU: the period, who
 * pays the return, where the function is): the locked global texts, the
 * same in every design (`useWithdrawalInformation`).
 *
 * A legal text that changed while the shopper was completing the order
 * (`changed`: read again before the order was sent, or refused by Django
 * as no longer in force) is linked above the notice, for the shopper to
 * read before placing the order again (`Checkout/LegalTextsChanged`).
 */
withDefaults(defineProps<{
  /** The legal texts that changed since the shopper was shown them. */
  changed?: readonly CheckoutLegalDocumentEnum[]
}>(), { changed: () => [] })

const { t } = useStoreI18n('components/Checkout/TermsNotice')
const localePath = useLocalePath()
const withdrawalInformation = useWithdrawalInformation()
</script>

<template>
  <div class="flex flex-col gap-3">
    <CheckoutLegalTextsChanged :changed="changed" />
    <p class="text-sm text-toned">
      {{ t('before') }}<ULink
        :to="localePath('terms-of-use')"
        target="_blank"
        class="font-medium text-accent underline"
      >{{ t('terms') }}</ULink>{{ t('middle') }}<ULink
        :to="localePath('privacy-policy')"
        target="_blank"
        class="font-medium text-accent underline"
      >{{ t('privacy') }}</ULink>{{ t('after') }}
      {{ withdrawalInformation }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  before: "Με την παραγγελία αποδέχεστε τους "
  terms: Όρους χρήσης
  middle: ". Για το πώς επεξεργαζόμαστε τα στοιχεία σας, δείτε την "
  privacy: Πολιτική απορρήτου
  after: "."
en:
  before: "By placing your order you accept the "
  terms: Terms of use
  middle: ". How we use your data is explained in our "
  privacy: Privacy policy
  after: "."
</i18n>
