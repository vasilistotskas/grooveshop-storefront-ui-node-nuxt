<script lang="ts" setup>
/**
 * The thank-you page's offer to a signed-out buyer: save the details in an
 * account made with the order's email (`useCheckoutSuccess`'s
 * `offersAccount`). Each design puts its own sign-up form in the slot, so
 * the terms box, the newsletter box and the allauth flow are the sign-up
 * page's. Once the account verifies that address, Django moves this order
 * and the other guest orders placed with it into the account.
 */
defineProps<{
  email: string
}>()

const { t } = useStoreI18n('components/Checkout/SuccessAccount')
</script>

<template>
  <section
    aria-labelledby="success-account"
    class="flex flex-col gap-4"
  >
    <div class="flex flex-col gap-1">
      <h2
        id="success-account"
        class="text-xl font-bold text-highlighted"
      >
        {{ t('title') }}
      </h2>
      <p class="text-toned">
        {{ t('lead', { email }) }}
      </p>
    </div>
    <slot />
  </section>
</template>

<i18n lang="yaml">
el:
  title: Αποθήκευσε τα στοιχεία σου
  lead: "Φτιάξε λογαριασμό με το {email}. Μόλις επιβεβαιώσεις τη διεύθυνση, αυτή η παραγγελία και όσες έκανες ως επισκέπτης με αυτήν μπαίνουν στον λογαριασμό σου."
en:
  title: Save your details
  lead: "Create an account with {email}. Once you confirm the address, this order and the others you placed as a guest with it join your account."
</i18n>
