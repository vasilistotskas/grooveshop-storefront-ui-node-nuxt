<script lang="ts" setup>
const tenantStore = useTenantStore()

// The checkout header resolves like every other piece of chrome: the
// platform's unless the tenant ships its own (app/utils/variantRegistry.ts).
const checkoutHeader = computed(() =>
  resolveChrome('checkout_header', tenantStore.schemaName),
)
</script>

<template>
  <div class="relative">
    <ChromeSkipLink />

    <component :is="checkoutHeader" />

    <UMain
      id="main-content"
      as="main"
    >
      <section
        data-clarity-mask="true"
        class="flex w-full flex-1 flex-col"
      >
        <slot />
      </section>
    </UMain>
  </div>
</template>
