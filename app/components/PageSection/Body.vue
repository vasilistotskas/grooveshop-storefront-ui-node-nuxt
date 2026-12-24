<script lang="ts" setup>
import type { Component } from 'vue'

/**
 * A section's own component, inside the boundary `PageSectionRenderer` puts
 * around it. A script the visitor's connection dropped is no fault of the
 * section and stops here, so the boundary does not take away what the server
 * already drew (`useChunkFailureBoundary`).
 */
defineProps<{ component: Component, section: BuilderSection }>()

useChunkFailureBoundary()
</script>

<template>
  <component
    :is="component"
    v-bind="section.props"
  />
</template>
