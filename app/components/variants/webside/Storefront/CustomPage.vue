<script lang="ts" setup>
import { WebsidePageBreadcrumb } from '#components'

const props = defineProps<{
  /** The page's slug, when it is not the route's: a share-preview link draws the page it names. */
  slug?: string
}>()

const { sections, heading } = await useCustomPage(props.slug, label => h(WebsidePageBreadcrumb, { label }))
</script>

<template>
  <WebsidePageSectionsShell :sections="sections">
    <template #title>
      <!-- Every page owns exactly one h1. Visually hidden, as the homepage's: the
           sections own the visible top of the page. -->
      <WebsidePageTitle
        v-if="heading"
        :text="heading"
        class="sr-only"
      />
    </template>
  </WebsidePageSectionsShell>
</template>
