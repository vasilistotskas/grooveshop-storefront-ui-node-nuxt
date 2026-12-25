<script lang="ts" setup>
const props = defineProps<{
  /** The page's slug, when it is not the route's: a share-preview link draws the page it names. */
  slug?: string
}>()

const { t } = useI18n()
const route = useRoute()
const tenantStore = useTenantStore()

const slug = props.slug ?? ('slug' in route.params ? route.params.slug : '')

if (!slug) {
  throw missingPageError(t)
}

// The `await` is what makes the checks below meaningful: Nuxt hands
// useFetch's promise to onServerPrefetch and lets setup run on, so
// WITHOUT it data/error are still null here on every server render and
// the 404 branch fires unconditionally. Awaiting suspends setup, same
// as every other data-driven page in app/pages/**.
const { page, sections, seoTitle, error } = await useBuilderPage(slug)

if (error.value || !page.value) {
  // Distinguish "page really absent" (404) from "backend unavailable"
  // (5xx / timeout) — same normalization as products/[id]/[slug].vue
  // and blog/post/[id]/[slug].vue.
  throw missingPageError(t, error.value)
}

// What a reader sees at the top of the page, and a title that is LOCALISED. The
// page's own `seoTitle`, when the operator set one, beats it (`useBuilderPage`
// emits it at high priority); a page with neither keeps the store's default title.
const pageTitle = computed(() => sectionsTitle(sections.value))

// The page's h1 where no section draws one: the title the store gave the page, or
// its first heading, or, for a page without a word, the store's name.
const pageHeading = computed(() => seoTitle.value || pageTitle.value || tenantStore.storeName)

useSeoMeta({
  title: () => pageTitle.value,
})
useHead({
  title: () => pageTitle.value,
})
</script>

<template>
  <WebsidePageSectionsShell :sections="sections">
    <template #title>
      <!-- Every page owns exactly one h1. Visually hidden, as the homepage's: the
           sections own the visible top of the page. -->
      <WebsidePageTitle
        v-if="!sectionsProvideHeading(sections)"
        :text="pageHeading"
        class="sr-only"
      />
    </template>
  </WebsidePageSectionsShell>
</template>
