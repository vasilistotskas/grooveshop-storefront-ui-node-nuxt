<script lang="ts" setup>
import type { BreadcrumbTrailItem } from '~/components/Page/Breadcrumb.vue'

/**
 * The crumbs over the page of a record (a product), at that page's measure
 * (`Product/Band`). Drawn here rather than by webside's breadcrumb, whose
 * labels come from the route.
 */
const props = defineProps<{ trail: BreadcrumbTrailItem[] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()

const items = computed(() => [
  {
    to: localePath('index'),
    label: t('breadcrumb.items.index.label'),
    icon: t('breadcrumb.items.index.icon'),
  },
  ...props.trail.map(({ label, to }) => ({ label, to: to ? localePath(pathLocation(to)) : route.path })),
])
</script>

<template>
  <PageTrail
    class="
      mx-auto mt-2 max-w-7xl
      sm:px-6
      md:mt-4
      lg:px-8
    "
  >
    <UBreadcrumb
      :items="items"
      :ui="{
        item: `
          text-primary-950
          dark:text-primary-50
        `,
        root: `
          text-xs
          md:text-base
        `,
      }"
      class="mb-5"
    />
  </PageTrail>
</template>
