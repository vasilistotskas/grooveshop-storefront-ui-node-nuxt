<script lang="ts" setup>
/**
 * Webside's terms notice above the sidebar's order button and the gift card
 * page's pay button (`purchase`): states that doing so accepts the terms of
 * use and points to the privacy policy, each linked in a new tab so the cart
 * and the filled-in form stay where they are.
 * It also says where the withdrawal function is, part of the information
 * a shopper gets before the contract (art. 6(1)(h) of Directive
 * 2011/83/EU): the locked global text, the same in every design.
 *
 * A legal text that changed while the shopper was completing the purchase
 * (`changed`: read again before it was sent, or refused by Django as no
 * longer in force) is linked above the notice, for the shopper to read
 * before trying again (`Checkout/LegalTextsChanged`).
 */
const props = withDefaults(defineProps<{
  /** What the button beside the notice buys. */
  purchase: PurchaseKind
  /** The legal texts that changed since the shopper was shown them. */
  changed?: readonly CheckoutLegalDocumentEnum[]
}>(), { changed: () => [] })

const { t } = useStoreI18n('components/variants/webside/Checkout/TermsNotice')
const localePath = useLocalePath()
const withdrawalInformation = useWithdrawalInformation(() => props.purchase)
</script>

<template>
  <div class="flex flex-col gap-3">
    <CheckoutLegalTextsChanged
      :purchase="purchase"
      :changed="changed"
    />
    <p class="text-sm text-muted">
      {{ purchase === 'gift_card' ? t('before_gift_card') : t('before') }}<ULink
        :to="localePath('terms-of-use')"
        target="_blank"
        class="
          font-medium text-primary
          hover:underline
        "
      >{{ t('terms') }}</ULink>{{ t('middle') }}<ULink
        :to="localePath('privacy-policy')"
        target="_blank"
        class="
          font-medium text-primary
          hover:underline
        "
      >{{ t('privacy') }}</ULink>{{ t('after') }}
      {{ withdrawalInformation }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  before: "Με την παραγγελία αποδέχεστε τους "
  before_gift_card: "Με την αγορά της δωροκάρτας αποδέχεστε τους "
  terms: Όρους χρήσης
  middle: ". Για το πώς επεξεργαζόμαστε τα στοιχεία σας, δείτε την "
  privacy: Πολιτική απορρήτου
  after: "."
en:
  before: "By placing your order you accept the "
  before_gift_card: "By buying the gift card you accept the "
  terms: Terms of use
  middle: ". How we use your data is explained in our "
  privacy: Privacy policy
  after: "."
</i18n>
