import type { VNodeChild } from 'vue'

/**
 * A page the store made (`/[slug]`), for the body of every design: its
 * sections, the h1 it takes where no section draws one, and its trail. It is
 * the page of the route, or `slug` on a share link, which draws the page it names.
 *
 * Its trail is home and then the page, as `drawTrail` draws it in the design,
 * in the section the store put its `page_trail` in: with none the page has no
 * trail (`pageHasTrail`), so a landing page opens with its first section.
 */
export async function useCustomPage(slugOf: string | undefined, drawTrail: (label: string) => VNodeChild) {
  const { t } = useI18n({ useScope: 'global' })
  const route = useRoute()
  const tenantStore = useTenantStore()
  const inPageScope = useSetupScope()

  const slug = slugOf ?? ('slug' in route.params ? route.params.slug : '')
  if (!slug) throw missingPageError(t)

  // The `await` is what makes the checks below meaningful: Nuxt hands
  // useFetch's promise to onServerPrefetch and lets setup run on, so
  // WITHOUT it data/error are still null here on every server render and
  // the 404 branch fires unconditionally. Awaiting suspends setup, same
  // as every other data-driven page in app/pages/**.
  const { page, sections, trail, seoTitle, error } = await useBuilderPage(slug)

  // Distinguish "page really absent" (404) from "backend unavailable"
  // (5xx / timeout) — same normalization as products/[id]/[slug].vue
  // and blog/post/[id]/[slug].vue.
  if (error.value || !page.value) throw missingPageError(t, error.value)

  // What a reader sees at the top of the page, and a title that is LOCALISED. The
  // page's own `seoTitle`, when the operator set one, beats it (`useBuilderPage`
  // emits it at high priority); a page with neither keeps the store's default title.
  const title = computed(() => sectionsTitle(sections.value))
  inPageScope(() => {
    useSeoMeta({ title: () => title.value })
    useHead({ title: () => title.value })
  })

  trail.crumbs.value = () => drawTrail(title.value || seoTitle.value || tenantStore.storeName)

  return {
    sections,
    /** The page's h1 where no section draws one: the title the store gave the page, or its first heading, or, for a page without a word, the store's name. */
    heading: computed(() => sectionsProvideHeading(sections.value) ? undefined : seoTitle.value || title.value || tenantStore.storeName),
  }
}
