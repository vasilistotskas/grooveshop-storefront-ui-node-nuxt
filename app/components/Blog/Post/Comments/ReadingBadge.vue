<script lang="ts" setup>
/**
 * The badge a reader chose to show beside their name, on the comment card of
 * every design. `name` is the store's own word for it: text, never HTML.
 */
defineProps<{ name: string }>()
</script>

<template>
  <UBadge
    icon="i-lucide-book-open"
    color="neutral"
    variant="subtle"
    size="sm"
    class="min-w-0"
  >
    <!-- The slot, not `label`, which would cut a long name off. -->
    <span class="min-w-0 wrap-anywhere">{{ name }}</span>
  </UBadge>
</template>
