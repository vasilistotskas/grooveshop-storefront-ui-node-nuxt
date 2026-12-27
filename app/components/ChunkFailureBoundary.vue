<script lang="ts" setup>
/**
 * Goes inside a `NuxtErrorBoundary` whose message is about something else, a
 * payment for example: a script the connection dropped is no failure of what it
 * holds, so the boundary never hears of it and the rest of it stays
 * (`useChunkFailureBoundary`).
 */
defineSlots<{ default: (props: object) => unknown }>()

useChunkFailureBoundary()
</script>

<template>
  <slot />
</template>
