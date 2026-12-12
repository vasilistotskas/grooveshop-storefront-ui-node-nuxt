<script lang="ts" setup>
/** The `button` element: a `UButton` with the settings its part has over the look it is given; with no label or no link it draws nothing. */
const props = defineProps<{
  part: ButtonElementProps | undefined
  look: ButtonElementLook
}>()

const read = useButtonElement()
const button = computed(() => read(props.part, props.look))
</script>

<template>
  <UButton
    v-if="button"
    v-bind="button.mark"
    :to="button.to"
    :label="button.label"
    :color="button.color"
    :variant="button.variant"
    :size="button.size"
    :icon="button.icon"
  />
</template>
