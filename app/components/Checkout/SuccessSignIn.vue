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
  <section
    aria-labelledby="success-sign-in"
    class="
      mx-auto flex max-w-xl flex-col items-start gap-4 rounded-[1.25rem]
      bg-default p-6 ring ring-default
      sm:p-8
    "
  >
    <UIcon
      name="i-lucide-user-round-check"
      class="size-8 text-highlighted"
    />
    <h1
      id="success-sign-in"
      class="text-2xl font-bold text-balance text-highlighted"
    >
      {{ t('title') }}
    </h1>
    <p class="text-toned">
      {{ t('lead') }}
    </p>
    <UButton
      :label="t('sign_in')"
      :to="localePath(signIn)"
      color="neutral"
      size="lg"
    />
  </section>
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
