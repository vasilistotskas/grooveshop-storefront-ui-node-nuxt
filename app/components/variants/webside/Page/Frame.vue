<script lang="ts" setup>
/** webside's frame of a page made of sections: the breadcrumb, then its sections in webside's shell. */
const props = defineProps<{
  sections: BuilderSection[]
  /** The page's h1, for a page whose sections draw none and whose body has it to say. */
  heading?: string
}>()

defineSlots<{
  /** The page's own breadcrumb (a product's), in place of the route's. */
  trail?: (props: object) => unknown
}>()

/** Over a section laid edge to edge the shell has no frame, so the breadcrumb brings the frame's room above it. */
const overBand = computed(() => props.sections[0] !== undefined && sectionDrawsBand(props.sections[0]))
</script>

<template>
  <WebsidePageSectionsShell :sections="sections">
    <template #title>
      <slot
        v-if="$slots.trail"
        name="trail"
      />
      <PageTrail
        v-else
        :class="overBand && `
          mt-2
          md:mt-4
        `"
      >
        <WebsidePageBreadcrumb />
      </PageTrail>
      <WebsidePageTitle
        v-if="heading"
        :text="heading"
      />
    </template>
  </WebsidePageSectionsShell>
</template>
