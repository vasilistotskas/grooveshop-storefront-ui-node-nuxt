<script lang="ts" setup>
/**
 * The store's sections of a page that is somebody's own (the cart, the
 * checkout, the account, the sign-in), below its working part, which nothing
 * here can hold up or take away:
 *
 * - the browser draws them, after the page is there, so a section that never
 *   finishes leaves the page and the sections around it as they are;
 * - their document has a second to arrive (`PRIVATE_SECTIONS_WITHIN_MS`);
 * - one that throws takes only itself away (`PageSection/Boundary.vue`).
 *
 * Only the sections of `PRIVATE_PAGE_SECTIONS`, whatever the document holds,
 * and a video in a text stays a link, so no other site is on the page.
 */
const props = defineProps<{ pageType: PrivatePageKey }>()

const tenantStore = useTenantStore()
const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName))

const { sections } = await useBuilderSections(props.pageType, { browserWithin: PRIVATE_SECTIONS_WITHIN_MS })
const accepted: ReadonlySet<string> = new Set(PRIVATE_PAGE_SECTIONS)
const drawn = computed(() => sections.value
  .filter(({ componentType }) => accepted.has(componentType))
  .map(section => ({ ...section, embeddedVideos: [] })))
</script>

<template>
  <ClientOnly>
    <component
      :is="frame"
      v-if="drawn.length"
      :sections="drawn"
    >
      <!-- The page above has its breadcrumb. -->
      <template #trail />
    </component>
  </ClientOnly>
</template>
