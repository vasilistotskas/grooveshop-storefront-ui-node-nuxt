<script lang="ts" setup>
/**
 * An open slot: the `element_group` part of a section, drawn as a wrapping row
 * of its elements in the order the merchant gave them, each by
 * `PageSection/Element`. Nothing is drawn while it holds no element that draws
 * something (`useElementGroup`) or while it is hidden (the section then
 * receives no part at all), so a section that offers a slot is the page it was
 * until an element is added and given something to show. Each type is dressed
 * by `looks` (`ELEMENT_GROUP_LOOKS`) where the merchant chose nothing; the section's own
 * markup around the slot, and any class on it, are the section's.
 */
const props = withDefaults(defineProps<{
  group: ElementGroupProps | undefined
  /** What dresses each type, for a slot on a ground of its own. */
  looks?: ElementLooks
}>(), {
  looks: () => ELEMENT_GROUP_LOOKS,
})

const read = useElementGroup()
const elements = computed(() => read(props.group))
const mark = useBuilderMark()
</script>

<template>
  <div
    v-if="elements.length"
    v-bind="mark(group)"
    :class="['flex flex-wrap items-center gap-3', ELEMENTS_FIT]"
  >
    <PageSectionElement
      v-for="item in elements"
      :key="item.part.nodeId"
      :type="item.type"
      :part="item.part"
      :look="looks[item.type]"
    />
  </div>
</template>
