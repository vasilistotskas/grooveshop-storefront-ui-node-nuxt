<script lang="ts" setup>
/**
 * A brand page: a route whose whole body is its published builder page
 * (`about`, `vision`, `what-is-microlearning`, `why-microlearning`).
 *
 * One component for the four routes, because they differ only in the
 * page type they ask for, and for every design, whose frame
 * (`page_frame`) draws the trail, the title and the sections. A store that
 * has not built one gets a 404, not an empty page.
 */
const props = defineProps<{
  pageType: string
}>()

const { t, te } = useStoreI18n('components/Storefront/BrandPage')

const tenantStore = useTenantStore()
const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName))
// On a navigation in the browser the frame's file is asked for together with the page's sections, not after them.
if (import.meta.client) preloadComponent(frame.value)

const { page, sections, seoTitle, error } = await useBuilderPage(props.pageType)

/**
 * The page's own heading and document title.
 *
 * This body rendered its published sections and NOTHING else: no `<h1>`
 * and no `useSeoMeta`, so `/about` shipped zero headings and a `<title>`
 * that was the store name twice.
 *
 * So: the operator's `seoTitle` when they set one, else a translated
 * title for the page type. The `<h1>` is stood down when a section
 * already provides the page heading, the same rule the contact page
 * uses — two `<h1>`s is its own defect.
 */
const fallbackKey = computed(() => `page.${props.pageType}`)
const pageTitle = computed(
  () => seoTitle.value
    || (te(fallbackKey.value) ? t(fallbackKey.value) : ''),
)
const showTitle = computed(
  () => Boolean(pageTitle.value) && !sectionsProvideHeading(sections.value),
)

useSeoMeta({
  title: () => pageTitle.value || undefined,
})

// A page that is not published must fail LOUDLY. Rendering an
// empty <main> with HTTP 200 is a soft-404: Google keeps it indexed, and
// the footer of any tenant that links here would advertise a blank page.
// Same normalization as the custom [slug] page — a backend outage is
// 503, a genuinely absent page is 404.
if (error.value || !page.value) {
  throw missingPageError(t, error.value)
}
</script>

<template>
  <component
    :is="frame"
    :sections="sections"
    :heading="showTitle ? pageTitle : undefined"
  />
</template>

<i18n lang="yaml">
el:
  page:
    about: Σχετικά με εμάς
    vision: Όραμα
en:
  page:
    about: About us
    vision: Vision
</i18n>
