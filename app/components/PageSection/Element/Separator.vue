<script lang="ts" setup>
/** The `separator` element: a `USeparator` with the settings its part has over the look it is given. */
const props = defineProps<{
  part: SeparatorElementProps | undefined
  look: SeparatorElementLook
}>()

const read = useSeparatorElement()
const separator = computed(() => read(props.part, props.look))
</script>

<template>
  <USeparator
    v-if="separator"
    v-bind="separator.mark"
    :label="separator.label"
    :icon="separator.icon"
    :color="separator.color"
    :size="separator.size"
    :type="separator.type"
    :orientation="separator.orientation"
    :position="separator.position"
  />
</template>
