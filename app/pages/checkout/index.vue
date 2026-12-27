<script lang="ts" setup>
definePageMeta({
  // Where the page editor previews it, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/checkout',
  layout: 'checkout',
  middleware: [
    // No cart, no order to create: the page is gone with the cart.
    'cart-enabled',
    'checkout-admission',
  ],
})

usePaymentReturnNotice()
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('checkout', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
  />
</template>
