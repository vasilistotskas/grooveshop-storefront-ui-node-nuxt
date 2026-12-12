<script lang="ts" setup>
/** The `badge` element: a `UBadge` with the settings its part has over the look it is given. */
const props = defineProps<{
  part: BadgeElementProps | undefined
  look: BadgeElementLook
}>()

const read = useBadgeElement()
const badge = computed(() => read(props.part, props.look))
</script>

<template>
  <UBadge
    v-if="badge"
    v-bind="badge.mark"
    :label="badge.label"
    :icon="badge.icon"
    :color="badge.color"
    :variant="badge.variant"
    :size="badge.size"
    :trailing="badge.trailing"
  />
</template>
