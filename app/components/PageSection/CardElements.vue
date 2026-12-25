<script lang="ts" setup>
/**
 * The elements a merchant put in a card, as an open slot draws its own
 * (`PageSection/ElementGroup`). A linked card is one link laid over all of it
 * (`PageSection/CardTitle`): what can be pressed stands above that link, and a
 * press on the rest follows it. On the editor's preview every element stands
 * above it, to be picked.
 */
defineProps<{ elements?: ElementItem[] }>()

const onCanvas = useBuilderSurface() === 'canvas'
</script>

<template>
  <PageSectionElementGroup
    :group="{ elements }"
    :class="onCanvas ? '*:relative' : `
      [&_a]:relative
      [&_button]:relative
    `"
  />
</template>
