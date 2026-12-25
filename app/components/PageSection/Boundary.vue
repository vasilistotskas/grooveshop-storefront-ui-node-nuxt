<script lang="ts" setup>
import type { Component } from 'vue'

/**
 * A section that takes only itself away when it fails: the page, and whatever
 * a shopper came to do on it, stays. On the editor's preview it is drawn again
 * on the next change of it.
 */
const props = defineProps<{ component: Component, section: BuilderSection }>()

defineSlots<{
  /** What stands in its place once it failed; nothing for a visitor. */
  error?: (props: object) => unknown
}>()

const onFailed = useSectionFailure(() => props.section)
const boundary = useTemplateRef<{ clearBoundaryError: () => void }>('boundary')
watch(() => props.section, () => boundary.value?.clearBoundaryError())
</script>

<template>
  <NuxtErrorBoundary
    ref="boundary"
    @error="onFailed"
  >
    <PageSectionBody
      :component="component"
      :section="section"
    />
    <template #error>
      <slot name="error" />
    </template>
  </NuxtErrorBoundary>
</template>
