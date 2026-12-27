<script lang="ts" setup>
/**
 * The thank-you page of an order that belongs to an account now, opened
 * signed out (`useCheckoutSuccess`'s `signInRequired`): Django joins a
 * guest's orders to the account that verifies their address, and from then
 * on only that account opens them. The sign-in brings the shopper back to
 * this page (`useAuthLinks`), in its language. Every design draws it.
 */
const { t } = useStoreI18n('components/Checkout/SuccessSignIn')
const localePath = useLocalePath()
const { signIn } = useAuthLinks()
</script>

<template>
  <CheckoutNotice
    icon="i-lucide-user-round-check"
    :title="t('title')"
    :lead="t('lead')"
  >
    <UButton
      :label="t('sign_in')"
      :to="localePath(signIn)"
      color="neutral"
      size="lg"
    />
  </CheckoutNotice>
</template>

<i18n lang="yaml">
el:
  title: Η παραγγελία είναι στον λογαριασμό σου
  lead: Η παραγγελία ανήκει πλέον στον λογαριασμό με το email της. Συνδέσου για να τη δεις.
  sign_in: Σύνδεση
en:
  title: This order is in your account
  lead: The order now belongs to the account with its email. Sign in to see it.
  sign_in: Sign in
</i18n>
