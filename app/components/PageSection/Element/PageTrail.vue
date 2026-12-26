<script lang="ts" setup>
/** The `page_trail` element: the page's own trail, as its design draws it, in the place the store gave it (`usePageTrail`). */
defineProps<{ part: UiPart | undefined }>()

const mark = useBuilderMark()
const trail = usePageTrail()
</script>

<template>
  <!-- The room under a trail at the top of a page is that place's, not the trail's. -->
  <div
    v-if="part && trail?.placed.value && trail.crumbs.value"
    v-bind="mark(part)"
    class="
      w-full text-start
      [&>nav]:mb-0
    "
  >
    <component :is="trail.crumbs.value" />
  </div>
</template>
