<script lang="ts" setup>
/** The frame of a page made of sections: the breadcrumb, then the page's sections as full-width bands. */
defineProps<{
  sections: BuilderSection[]
  /** The page's h1, for a page whose sections draw none and whose body has it to say. */
  heading?: string
}>()

defineSlots<{
  /** The page's own breadcrumb (a product's), in place of the route's. */
  trail?: (props: object) => unknown
}>()
</script>

<template>
  <PageSectionsShell :sections="sections">
    <template #title>
      <slot
        v-if="$slots.trail"
        name="trail"
      />
      <template v-else>
        <!-- A page that opens with its own hero has no room above it for a
             breadcrumb: the hero is the top of the page and owns its h1. Under
             anything else it is no reason to leave the breadcrumb out. The crumb
             needs a content frame of its own, because the stack under it is
             full-width bands that each carry theirs. -->
        <PageTrail
          contained
          :shown="!sectionsProvideHeading(sections.slice(0, 1))"
          class="pt-6"
        >
          <PageBreadcrumb />
        </PageTrail>
      </template>
      <UContainer v-if="heading">
        <PageTitle
          :text="heading"
          class="mb-4"
        />
      </UContainer>
    </template>
  </PageSectionsShell>
</template>
