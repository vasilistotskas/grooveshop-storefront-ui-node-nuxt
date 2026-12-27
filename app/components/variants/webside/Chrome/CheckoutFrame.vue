<script lang="ts" setup>
/**
 * What webside draws around the checkout: its measure, the store's sections
 * below the page (`Storefront/FramedPage`) and, last on the page whatever the
 * store adds, the withdrawal's link, the cookie settings and who sells.
 */
defineSlots<{ default: (props: object) => unknown }>()
</script>

<template>
  <WebsidePageWrapper
    class="
      max-w-6xl
      *:not-first:mt-8
    "
  >
    <StorefrontFramedPage template="checkout">
      <slot />
    </StorefrontFramedPage>

    <!-- The checkout has no site footer; the withdrawal function's link,
         the cookie settings (the banner says they are at the bottom of every
         page) and the seller's identity, as the mobile footer has it, are on
         it. A new tab for the withdrawal, so the checkout keeps what was
         typed. -->
    <div class="flex flex-col items-center gap-2 text-center">
      <div class="flex flex-wrap items-center justify-center gap-x-6">
        <WithdrawalLink
          target="_blank"
          class="
            flex min-h-11 items-center text-sm text-muted underline
            underline-offset-4
            hover:text-default
          "
        />
        <CookieSettingsButton
          class="
            flex min-h-11 items-center text-sm text-muted underline
            underline-offset-4
            hover:text-default
          "
        />
      </div>
      <WebsideMerchantIdentity class="*:justify-center" />
    </div>
  </WebsidePageWrapper>
</template>
