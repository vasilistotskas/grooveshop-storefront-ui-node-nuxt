<script lang="ts" setup>
/**
 * The open slot of a page's anchor, where a merchant put elements of their own.
 * It waits for its scripts alone: each element is loaded by itself, and without
 * a `Suspense` of its own the page it stands on is not live, or not even opened
 * from a link, before the last of them has come. One that never comes left a
 * product and a cart that nobody could buy from. What the server drew stays
 * until then; a page opened from a link has the elements when they come.
 */
defineProps<{ group: ElementGroupProps }>()
</script>

<template>
  <Suspense>
    <LazyPageSectionOpenSlotElements :group="group" />
  </Suspense>
</template>
