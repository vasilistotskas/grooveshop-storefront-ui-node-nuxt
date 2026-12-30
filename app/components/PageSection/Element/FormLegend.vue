<script lang="ts" setup>
/** A question of a store's form whose answers are all in sight: its words, whether it must be answered, and the line under them. */
defineProps<{
  label: string
  description?: string
  /** The word for it, where it must be answered. */
  required?: string
  /** Its control tells a screen reader nothing of that, so the word is read too. */
  spoken?: boolean
}>()
const mark = useBuilderMark()
</script>

<template>
  <span
    :data-builder-text="mark.text('/label')"
    class="wrap-anywhere"
  >{{ label }}</span>
  <span
    v-if="required"
    :aria-hidden="spoken ? undefined : 'true'"
    class="font-normal text-toned"
  > ({{ required }})</span>
  <span
    v-if="description"
    :data-builder-text="mark.text('/description')"
    class="block font-normal whitespace-pre-line text-toned"
  >{{ description }}</span>
</template>
