<script lang="ts" setup>
/** webside's frame of a page made of sections: the breadcrumb, then its sections in webside's shell. */
defineProps<{ sections: BuilderSection[] }>()

defineSlots<{
  /** The page's own breadcrumb (a product's), in place of the route's. */
  trail?: (props: object) => unknown
}>()
</script>

<template>
  <WebsidePageSectionsShell :sections="sections">
    <template #title>
      <slot
        v-if="$slots.trail"
        name="trail"
      />
      <PageTrail v-else>
        <WebsidePageBreadcrumb />
      </PageTrail>
    </template>
  </WebsidePageSectionsShell>
</template>
