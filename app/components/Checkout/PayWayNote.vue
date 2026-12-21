<script lang="ts" setup>
/**
 * The store's note for the order's pay way on the thank-you page, in every
 * design (`useCheckoutSuccess`'s `confirmationNote`): the rich text the
 * order confirmation emails print, sanitised.
 */
defineProps<{
  html: string
}>()
</script>

<template>
  <div
    class="
      pay-way-note rounded-lg border border-default bg-elevated/50 p-4 text-sm
      text-default
    "
    v-html="html"
  />
</template>

<style scoped>
/* TinyMCE stores ordered/unordered lists; without list-style they
   render as unmarked lines and numbered steps lose their order. */
.pay-way-note :deep(ol) {
  list-style: decimal;
  padding-inline-start: 1.25rem;
}

.pay-way-note :deep(ul) {
  list-style: disc;
  padding-inline-start: 1.25rem;
}

.pay-way-note :deep(p),
.pay-way-note :deep(ol),
.pay-way-note :deep(ul) {
  margin-block: 0.375rem;
}

.pay-way-note :deep(a) {
  text-decoration: underline;
}
</style>
