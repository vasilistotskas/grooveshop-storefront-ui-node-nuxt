<script lang="ts" setup>
/**
 * The order confirmation, in every design: the design's own
 * (`resolvePage('checkout-success')`), and below it the store's sections of
 * `checkout-success` (`Storefront/FramedPage`).
 *
 * The browser alone draws the page: the order is in this tab's storage, which a
 * server render cannot read (`app/utils/checkoutArrival.ts`). So the server
 * keeps the sections' place, and they come once the order is on the screen,
 * never above it.
 */
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('checkout-success', tenantStore.schemaName))
const drawn = ref(false)
</script>

<template>
  <StorefrontFramedPage
    template="checkout-success"
    bands
    :awaited="!drawn"
  >
    <ClientOnly>
      <component
        :is="body"
        @vue:mounted="() => { drawn = true }"
      />
      <template #fallback>
        <div class="min-h-[60vh]" />
      </template>
    </ClientOnly>
  </StorefrontFramedPage>
</template>
