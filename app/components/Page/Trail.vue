<script lang="ts" setup>
/**
 * The place of a page's trail: its breadcrumb, which the slot draws as the
 * design has it, in the room its class gives it. Nothing, that room included,
 * on a page whose store left it out or put it in a section of its own
 * (`providePageTrail`, the `page_trail` element, which then draws the slot).
 */
defineOptions({ inheritAttrs: false })

const { contained = false, shown = true } = defineProps<{
  /** In a container of the store's measure. */
  contained?: boolean
  /** Whether the page has room for it here. A section that holds it draws it all the same. */
  shown?: boolean
}>()

const slots = defineSlots<{ default: (props: object) => VNode[] }>()

const trail = usePageTrail()
if (trail) trail.crumbs.value ??= () => slots.default({})

const atTop = useTrailAtTop()
const here = computed(() => shown && atTop.value)
</script>

<template>
  <template v-if="here">
    <UContainer
      v-if="contained"
      v-bind="$attrs"
    >
      <slot />
    </UContainer>
    <div
      v-else-if="$attrs.class"
      v-bind="$attrs"
    >
      <slot />
    </div>
    <slot v-else />
  </template>
</template>
