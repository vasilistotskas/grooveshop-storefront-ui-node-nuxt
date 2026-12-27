<script lang="ts" setup>
/**
 * Marks the anchor a page draws in its own markup (`useSectionsAroundAnchor`)
 * on the editor's canvas, as `PageSection/Renderer` marks a section: a click on
 * it selects it. Nothing off the canvas.
 */
defineProps<{ section: BuilderSection | undefined }>()
defineSlots<{ default: (props: object) => unknown }>()

const onCanvas = useBuilderSurface() === 'canvas'
</script>

<template>
  <div
    v-if="onCanvas"
    v-bind="{ [BUILDER_CANVAS_NODE_ATTRIBUTE]: section?.id }"
    class="contents"
  >
    <slot />
  </div>
  <slot v-else />
</template>
