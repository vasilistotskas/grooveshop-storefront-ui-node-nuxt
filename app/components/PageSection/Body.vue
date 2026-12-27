<script lang="ts" setup>
import type { Component } from 'vue'

/**
 * A section's own component, inside the boundary `PageSectionRenderer` puts
 * around it. The boundary takes away what it draws, so only an error that left
 * the section undrawn may reach it. In the browser two others stop here: a
 * script the visitor's connection dropped, where what the server drew is still
 * good (`useChunkFailureBoundary`), and one raised once the section was drawn,
 * by a click for example, which is reported as before.
 */
defineProps<{ component: Component, section: BuilderSection }>()

if (import.meta.client) onErrorCaptured(error => noteSectionError(error))
useChunkFailureBoundary()

if (import.meta.client) {
  const nuxtApp = useNuxtApp()
  onErrorCaptured((error, instance, place) => {
    if (leavesUndrawn(place)) return
    void nuxtApp.callHook('vue:error', error, instance, place)
    return false
  })
}
</script>

<template>
  <component
    :is="component"
    v-bind="section.props"
  />
</template>
