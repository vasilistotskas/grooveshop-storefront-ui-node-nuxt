<script lang="ts" setup>
defineRouteRules({
  robots: false,
})
definePageMeta({
  // Where the page editor previews it, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/cart',
  layout: 'default',
  middleware: ['cart-enabled'],
})
const { $routeBaseName } = useNuxtApp()
const { currentRoute } = useRouter()
const cartStore = useCartStore()
// The checkout that sent the shopper here has just read the cart, if it could.
const sentByCheckout = () => {
  const { redirectedFrom } = currentRoute.value
  return redirectedFrom !== undefined && $routeBaseName(redirectedFrom) === 'checkout'
}
useFreshCart({ justRead: () => sentByCheckout() && !cartStore.readFailed })
usePaymentReturnNotice()
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('cart-page', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
  />
</template>
