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
const { t } = useStoreI18n('components/Storefront/ConfirmationPage')
// The order-confirmation page sets its document title once here, for every
// design, so no design's body can leave the tab at the store name alone.
useHead({ title: () => t('title') })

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

<i18n lang="yaml">
el:
  title: Η παραγγελία καταχωρήθηκε
en:
  title: Your order is in
</i18n>
