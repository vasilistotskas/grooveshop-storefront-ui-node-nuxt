<script lang="ts" setup>
/** On the editor's preview, in the place of a section (or an open slot) that failed: what a customer sees there, and what to do. */
</script>

<template>
  <UAlert
    color="warning"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="$t('builder_canvas.section_failed.title')"
    :description="$t('builder_canvas.section_failed.description')"
  />
</template>
