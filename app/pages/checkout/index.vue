<script lang="ts" setup>
definePageMeta({
  // Where the page editor previews it, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/checkout',
  layout: 'checkout',
  middleware: [
    // No cart, no order to create: the page is gone with the cart.
    'cart-enabled',
    function (to) {
      const { $i18n } = useNuxtApp()
      const t = $i18n.t.bind($i18n)
      const localePath = useLocalePath()
      const toast = useToast()
      // The cart store is already populated by the setup plugin before any
      // page renders (and before client-side navigations). Re-fetching here
      // via useRequestHeaders() is both redundant and unsafe — the composable
      // is not supported inside inline page middleware on the server.
      const cartStore = useCartStore()
      const cartItems = cartStore.cart?.items

      if (!cartItems || cartItems.length === 0) {
        // A shopper returning from a cancelled/failed hosted-checkout
        // redirect (?canceled / ?error) normally still has their cart: an
        // online order keeps it until the payment settles (django #839).
        // When it is empty anyway (emptied elsewhere, expired), sending
        // them to the cart with "cart empty" hid WHY the payment didn't complete
        // (the onMounted toast never ran because this middleware bounced
        // first). Surface the real reason.
        if (to.query.canceled) {
          toast.add({
            title: t('payment_canceled'),
            description: t('payment_canceled_description'),
            color: 'warning',
          })
        }
        else if (to.query.error) {
          toast.add({
            title: t('payment_error_title'),
            description: t('payment_error_description'),
            color: 'error',
          })
        }
        else {
          toast.add({
            title: t('cart_empty'),
            color: 'error',
          })
        }
        return navigateTo(localePath('cart'))
      }
    },
    'cart-without-problems',
  ],
})

const tenantStore = useTenantStore()
const body = computed(() => resolvePage('checkout', tenantStore.schemaName))
const previewed = usePrivatePreview()
</script>

<template>
  <component
    :is="body"
  />
  <LazyStorefrontPrivateSections
    v-if="previewed"
    :page-type="previewed"
  />
</template>
