<script lang="ts" setup>
const props = defineProps<{
  /** The block type whose layout the picture shows (`BUILDER_SCHEMATICS`), or a page's, in order, for the page. */
  type: string | readonly string[]
}>()

const view = computed(() => typeof props.type === 'string' ? BUILDER_SCHEMATIC_VIEW : BUILDER_PAGE_SCHEMATIC_VIEW)
const shapes = computed(() => typeof props.type === 'string' ? BUILDER_SCHEMATICS[props.type] ?? [] : builderPageSchematic(props.type))

/** The tones of a schematic, as the editor's palette paints them. */
const TONE_CLASS = {
  frame: 'fill-(--ui-bg-accented)',
  text: 'fill-(--ui-text-dimmed)',
  accent: 'fill-(--ui-primary)',
} as const satisfies Record<BuilderSchematicTone, string>
</script>

<template>
  <svg
    :viewBox="`0 0 ${view.width} ${view.height}`"
    class="block h-auto w-full"
    aria-hidden="true"
    focusable="false"
  >
    <rect
      v-for="(shape, index) in shapes"
      :key="index"
      :x="shape.x"
      :y="shape.y"
      :width="shape.width"
      :height="shape.height"
      :rx="shape.round ? Math.min(shape.width, shape.height) / 2 : 2"
      :class="TONE_CLASS[shape.tone]"
    />
  </svg>
</template>
