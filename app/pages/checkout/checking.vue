<script lang="ts" setup>
// Where `/checkout/viva-return` sends a shopper back from paying when it got
// no answer about the payment. Its address holds the payment's keys, which open
// the order, so no tracker runs here (`isPrivateUrl`).
defineRouteRules({
  robots: false,
})
definePageMeta({
  layout: 'default',
})
const route = useRoute()

const again = computed(() => {
  const payment = new URLSearchParams()
  for (const key of ['s', 't']) {
    const value = route.query[key]
    if (typeof value === 'string') payment.set(key, value)
  }
  return payment.size ? `/checkout/viva-return?${payment}` : undefined
})
</script>

<template>
  <UContainer
    class="
      py-8
      lg:py-12
    "
  >
    <CheckoutStillChecking :again="again" />
  </UContainer>
</template>
