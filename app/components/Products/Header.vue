<script lang="ts" setup>
/**
 * A listing's title and its one-line description.
 *
 * The title is optional because a store's own page layout can carry the
 * page heading instead (the products page's branded sections).
 */
withDefaults(defineProps<{
  title?: string
  description?: string
  /** `h2` where another part of the page has its h1 (`anchorHeading`). */
  level?: 'h1' | 'h2'
}>(), { level: 'h1' })
</script>

<template>
  <div class="flex flex-col gap-2">
    <component
      :is="level"
      v-if="title"
      class="
        font-display text-[2rem]/[1.05] font-bold tracking-tight
        text-highlighted
        lg:text-5xl/[1.05]
      "
    >
      {{ title }}
    </component>
    <p
      v-if="description"
      class="
        max-w-160 text-[0.9375rem] text-muted
        lg:text-[1.0625rem]
      "
    >
      {{ description }}
    </p>
  </div>
</template>
