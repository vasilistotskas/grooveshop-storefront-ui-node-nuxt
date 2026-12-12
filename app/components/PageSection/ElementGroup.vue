<script lang="ts" setup>
/**
 * An open slot: the `element_group` part of a section, drawn as a wrapping row
 * of its elements in the order the merchant gave them, each by
 * `PageSection/Element`. Nothing is drawn while it holds none (or while it is
 * hidden, when the section receives no part at all), so a section that offers
 * a slot is the page it was until an element is added. Each type is dressed
 * by `ELEMENT_GROUP_LOOKS` where the merchant chose nothing; the section's own
 * markup around the slot, and any class on it, are the section's.
 */
defineProps<{
  group: ElementGroupProps | undefined
}>()

const mark = useBuilderPartMark()
const looks = ELEMENT_GROUP_LOOKS
</script>

<template>
  <div
    v-if="group?.elements?.length"
    v-bind="mark(group)"
    class="flex flex-wrap items-center gap-3"
  >
    <PageSectionElement
      v-for="item in group.elements"
      :key="item.part.nodeId"
      :type="item.type"
      :part="item.part"
      :look="looks[item.type]"
    />
  </div>
</template>
