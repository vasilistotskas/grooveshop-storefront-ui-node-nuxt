<script lang="ts" setup>
import { PageBreadcrumb } from '#components'

const props = defineProps<{
  /** The page's slug, when it is not the route's: a share-preview link draws the page it names. */
  slug?: string
}>()

const { sections, heading } = await useCustomPage(props.slug, label => h(PageBreadcrumb, { items: [{ label }] }))
</script>

<template>
  <PageSectionsShell :sections="sections">
    <template #title>
      <!-- Every page owns exactly one h1. Visually hidden, as the homepage's: the
           sections own the visible top of the page. -->
      <PageTitle
        v-if="heading"
        :text="heading"
        class="sr-only"
      />
    </template>
  </PageSectionsShell>
</template>
