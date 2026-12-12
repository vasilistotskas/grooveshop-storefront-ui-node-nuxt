<script lang="ts" setup>
/** The `alert` element: a `UAlert` with the settings its part has over the look it is given. */
const props = defineProps<{
  part: AlertElementProps | undefined
  look: AlertElementLook
}>()

const read = useAlertElement()
const alert = computed(() => read(props.part, props.look))
</script>

<template>
  <UAlert
    v-if="alert"
    v-bind="alert.mark"
    :title="alert.title"
    :description="alert.description"
    :icon="alert.icon"
    :color="alert.color"
    :variant="alert.variant"
  />
</template>
