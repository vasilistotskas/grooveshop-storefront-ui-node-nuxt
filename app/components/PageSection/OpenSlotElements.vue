<script lang="ts" setup>
import ElementGroup from '~/components/PageSection/ElementGroup.vue'

/**
 * The elements of an open slot (`PageSection/OpenSlot`): what a merchant put there takes only
 * itself away when it fails, as a section of the page would. The anchor has no
 * boundary around it, so without one here a fault in a badge would take the
 * product off its page. The editor's preview says so in its place, where a
 * click still picks the slot.
 */
const props = defineProps<{ group: ElementGroupProps }>()

const onCanvas = useBuilderSurface() === 'canvas'
const mark = useBuilderMark()
const section = computed<BuilderSection>(() =>
  ({ id: props.group.nodeId ?? '', componentType: 'element_group', props: { group: props.group }, embeddedVideos: [] }))
</script>

<template>
  <PageSectionBoundary
    :component="ElementGroup"
    :section="section"
  >
    <template
      v-if="onCanvas"
      #error
    >
      <PageSectionFailedNote v-bind="mark(group)" />
    </template>
  </PageSectionBoundary>
</template>
