<script lang="ts" setup>
/**
 * The `button` element: a `UButton` with the settings its part has over the
 * look it is given; with no label or no link it draws nothing.
 */
const props = defineProps<{
  part: ButtonElementProps | undefined
  look: ButtonElementLook
}>()

const read = useButtonElement()
const button = computed(() => read(props.part, props.look))
</script>

<template>
  <PageSectionButton
    v-if="button"
    :button="button"
  />
</template>
