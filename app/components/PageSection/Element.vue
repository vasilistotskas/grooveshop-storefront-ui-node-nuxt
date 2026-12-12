<script lang="ts" setup generic="T extends ElementType">
/**
 * Draws one element node, whatever its type: the part a section or an open
 * slot holds (`sectionProps`, its settings and `nodeId`) as the Nuxt UI
 * component its type maps to (`elementRegistry`), dressed by the look the
 * caller gives for it. A hidden part (none given) draws nothing.
 */
const props = defineProps<{
  type: T
  part: ElementParts[T] | undefined
  /** `undefined` for an element with no look to dress (`image`). */
  look: ElementLooks[T]
}>()
</script>

<template>
  <component
    :is="elementRegistry[props.type]"
    :part="props.part"
    :look="props.look"
  />
</template>
