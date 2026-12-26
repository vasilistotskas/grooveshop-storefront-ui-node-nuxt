<script lang="ts" setup>
/**
 * The `button` element: a `UButton` with the settings its part has over the
 * look it is given; with no label or no link it draws nothing. A label with no
 * room for one line takes more, where Nuxt UI would cut it: a shopper has to
 * read what a button does.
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
    :ui="{ label: 'overflow-visible text-center whitespace-normal' }"
  />
</template>
