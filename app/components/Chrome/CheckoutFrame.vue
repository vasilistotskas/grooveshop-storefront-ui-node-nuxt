<script lang="ts" setup>
/**
 * What the default design draws around the checkout: its measure, the store's
 * sections below the page (`Storefront/FramedPage`) and, last on the page
 * whatever the store adds, the line with the withdrawal and the cookie settings.
 */
defineSlots<{
  default(props: object): any
}>()
</script>

<template>
  <div class="flex flex-1 flex-col">
    <UContainer
      class="
        flex w-full flex-1 flex-col gap-6 py-6
        lg:gap-8 lg:py-8
      "
    >
      <StorefrontFramedPage template="checkout">
        <slot />
      </StorefrontFramedPage>
    </UContainer>

    <CheckoutLegalFooter />
  </div>
</template>
