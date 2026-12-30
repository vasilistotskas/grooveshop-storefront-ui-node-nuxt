<script lang="ts" setup>
/**
 * A search field as a band — for a page whose job is to send the
 * visitor into the catalogue. The field is the `search` part
 * (`useSearchElement`): its own placeholder over the design's, and hidden,
 * the band keeps its title alone.
 */
const props = defineProps<{
  /** The operator's section title, from the section row itself. */
  title?: string
  /** The `search` part (`search_bar`'s `static`). */
  search?: SearchElementProps
}>()

/** The store's own search field: the header's search, in every design. */
const searchField = useDesignPart('search_field')
const searchElement = useSearchElement()

const field = computed(() => searchElement(props.search))
</script>

<template>
  <PageSectionBand
    v-if="title || field"
    :heading="title"
    padding="sm"
    :texts="{ heading: '/title' }"
  >
    <!-- Measured, not centred: the band left-aligns its heading, so a
         centred field would sit away from the title above it. -->
    <div
      v-if="field"
      v-bind="field.mark"
      class="w-full max-w-2xl"
    >
      <component
        :is="searchField.component"
        v-bind="searchField.props({ placeholder: field.placeholder })"
      />
    </div>
  </PageSectionBand>
</template>
