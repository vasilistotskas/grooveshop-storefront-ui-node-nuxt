<script lang="ts" setup>
/** The `language_select` element: the design's own control for the store's languages (`useDesignPart`), which draws nothing where there is one. */
defineProps<{ part: UiPart | undefined }>()

const mark = useBuilderMark()
const switcher = useDesignPart('language_switcher')
const tenantStore = useTenantStore()
</script>

<template>
  <div
    v-if="part && tenantStore.availableLocales.length > 1"
    v-bind="mark(part)"
    class="max-w-full"
  >
    <component
      :is="switcher.component"
      v-bind="switcher.props({})"
    />
  </div>
</template>
