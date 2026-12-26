<script lang="ts" setup>
/** What an element with nothing to draw says on the editor's preview, so it can be picked there. */
defineProps<{
  /** Why it draws nothing, where it cannot be filled in here. */
  text?: string
}>()
</script>

<template>
  <span
    class="
      inline-flex items-center gap-2 rounded-md border border-dashed
      border-accented px-3 py-2 text-sm text-muted
    "
  >
    <UIcon
      name="i-lucide-pencil"
      class="size-4 shrink-0"
    />
    {{ text ?? $t('builder_canvas.empty_element') }}
  </span>
</template>
