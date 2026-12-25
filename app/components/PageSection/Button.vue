<script lang="ts" setup>
/**
 * A section's button as it is drawn, in every section and design: the one
 * place that binds a `button` element (`useButtonElement`) to `UButton`. What
 * a section passes besides (a class, an arrow, a `ui`) goes on top of it.
 */
defineProps<{ button: ButtonElement }>()

defineSlots<{
  /** The section's own markup for the label, a wrapping one for instance. */
  default?(props: { label: string }): unknown
}>()
</script>

<template>
  <UButton
    v-bind="button.mark"
    :to="button.to"
    :label="button.label"
    :color="button.color"
    :variant="button.variant"
    :size="button.size"
    :icon="button.icon"
  >
    <template
      v-if="$slots.default"
      #default
    >
      <slot :label="button.label" />
    </template>
  </UButton>
</template>
