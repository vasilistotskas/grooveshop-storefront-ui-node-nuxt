<script lang="ts" setup>
/**
 * Draws one element node, whatever its type: the part a section or an open
 * slot holds (`sectionProps`, its settings and `nodeId`), by the platform's
 * own component for its type (`elementRegistry`) or as the Nuxt UI component
 * its type names (`Element/Ui`), dressed by the look the caller gives for it.
 * A hidden part (none given) draws nothing, and so does one with nothing to
 * show yet (`useElementDraws`): on the editor's preview it can leave a note in
 * its place (`noted`), to be seen and picked.
 */
const props = defineProps<{
  type: string
  part: UiPart | undefined
  /** What dresses it where the merchant chose nothing. */
  look?: ElementLook
  noted?: boolean
}>()

const mark = useBuilderMark()
const draws = useElementDraws()
const onCanvas = useBuilderSurface() === 'canvas'
const asNote = computed(() => props.noted && onCanvas && props.part !== undefined && !draws.stands({ type: props.type, part: props.part }))
const own = computed(() => elementRegistry[props.type])
</script>

<template>
  <LazyPageSectionElementEmptyNote
    v-if="asNote"
    v-bind="mark(part)"
  />
  <component
    :is="own"
    v-else-if="own"
    :part="part"
    :look="look"
  />
  <component
    :is="elementRegistry.ui"
    v-else
    :type="type"
    :part="part"
    :look="look"
  />
</template>
