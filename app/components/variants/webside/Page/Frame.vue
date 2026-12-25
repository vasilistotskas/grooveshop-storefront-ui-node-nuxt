<script lang="ts" setup>
/** webside's frame of a page made of sections: the breadcrumb, then its sections in webside's shell. */
defineProps<{ sections: BuilderSection[] }>()

defineSlots<{
  /** The breadcrumb of a record's page (a product's), in place of the route's. */
  trail?: (props: object) => unknown
}>()
</script>

<template>
  <WebsidePageSectionsShell
    :sections="sections"
    :class="$slots.trail && `
      mb-6
      md:mb-36 md:pb-6
    `"
  >
    <template #title>
      <slot name="trail">
        <WebsidePageBreadcrumb />
      </slot>
    </template>
  </WebsidePageSectionsShell>
</template>
