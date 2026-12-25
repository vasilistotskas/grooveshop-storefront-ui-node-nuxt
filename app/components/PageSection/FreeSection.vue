<script lang="ts" setup>
/** A section of elements alone (`free_section`), one under the other. An empty one is no band. */
const props = defineProps<{ style?: UiLook, elements?: UiItem[] }>()
const classes = computed(() => uiLookClasses(props.style)?.root)
</script>

<template>
  <section
    v-if="elements?.length"
    :class="['flex flex-col gap-6', classes]"
  >
    <PageSectionUiElement
      v-for="element in elements"
      :key="element.part.nodeId"
      v-bind="element"
    />
  </section>
</template>
