<script lang="ts" setup>
/**
 * The checkout's terms notice: states that placing the order accepts the
 * terms of use and the privacy policy, each linked in a new tab so the
 * cart and the filled-in form stay where they are.
 * It also says where the withdrawal function is, part of the information
 * a shopper gets before the contract (art. 6(1)(h) of Directive
 * 2011/83/EU): the locked global text, the same in every design.
 */
const { t } = useStoreI18n('components/Checkout/TermsNotice')
const localePath = useLocalePath()
// Without customer accounts there is no order page to withdraw from.
const customerAccounts = useStoreFeature('customerAccounts')
</script>

<template>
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
    {{ $t(customerAccounts ? 'withdrawal.notice' : 'withdrawal.notice_no_accounts') }}
  </p>
</template>

<i18n lang="yaml">
el:
  before: "Με την παραγγελία αποδέχεστε τους "
  terms: Όρους χρήσης
  middle: " και την "
  privacy: Πολιτική απορρήτου
  after: "."
en:
  before: "By placing your order you accept the "
  terms: Terms of use
  middle: " and the "
  privacy: Privacy policy
  after: "."
</i18n>
