<script lang="ts" setup>
import type { Component } from 'vue'

/**
 * A section that takes only itself away when it fails: the page, and whatever
 * a shopper came to do on it, stays.
 */
const props = defineProps<{ component: Component, section: BuilderSection }>()

const onFailed = useSectionFailure(() => props.section)
</script>

<template>
  <NuxtErrorBoundary @error="onFailed">
    <PageSectionBody
      :component="component"
      :section="section"
    />
    <template #error />
  </NuxtErrorBoundary>
</template>
