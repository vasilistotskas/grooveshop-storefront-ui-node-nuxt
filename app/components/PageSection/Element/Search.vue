<script lang="ts" setup>
/** The `search` element: the design's own search field, which opens the palette its header does (`useDesignPart`). */
const props = defineProps<{ part: UiPart | undefined }>()

const field = useDesignPart('search_field')
const search = useSearchElement()
const drawn = computed(() => search(props.part as SearchElementProps | undefined))
const catalogue = useStoreFeature('catalogue')
</script>

<template>
  <div
    v-if="catalogue && drawn"
    v-bind="drawn.mark"
    class="w-full max-w-2xl"
  >
    <component
      :is="field.component"
      v-bind="field.props({ placeholder: drawn.placeholder })"
    />
  </div>
</template>
