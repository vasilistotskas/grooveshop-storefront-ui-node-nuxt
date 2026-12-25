/** A page setting that is text, or `''`: the page's SEO copy, in the page's language. */
function settingText(page: BuilderPage | null, key: string): string {
  const value = page?.settings?.[key]
  return typeof value === 'string' ? value : ''
}

/**
 * A page of the store as its published release has it, for the page that LEADS
 * its route and speaks for it: its sections (`useBuilderSections`, which says
 * why it is awaited), and its own SEO copy as the route's title and description.
 */
export async function useBuilderPage(pageKey: string) {
  const inPageScope = useSetupScope()
  const { page, sections, status, error } = await useBuilderSections(pageKey)

  // The operator's own <title> and meta description. Django resolves them for
  // the page's language by laying that language's translations over the
  // default language's settings (`src/builder/published.py`, `localised`), so a
  // field not translated is the default language's text, and "empty" means
  // "not set in the default language either". An unset field emits NO tag at all, not a tag
  // with an empty value (which would still win the dedupe and then be
  // dropped, taking the page's own default with it). When set, the value must
  // beat those defaults even though this entry registers FIRST (every page
  // awaits this at the top of its setup, the page's and its sections'
  // `useSeoMeta` come later): unhead's dedupe keeps the entry with the LOWER
  // weight and only falls back to "later wins" at equal weight, so
  // `tagPriority: 'high'` is what makes the operator's value win. Keywords
  // are not emitted: search engines ignore them.
  const seoTitle = computed(() => settingText(page.value, 'seoTitle'))
  const seoDescription = computed(() => settingText(page.value, 'seoDescription'))
  inPageScope(() => {
    useHead(() => ({
      ...(seoTitle.value ? { title: seoTitle.value } : {}),
      meta: [
        ...(seoTitle.value ? [{ property: 'og:title', content: seoTitle.value }] : []),
        ...(seoDescription.value
          ? [
              { name: 'description', content: seoDescription.value },
              { property: 'og:description', content: seoDescription.value },
            ]
          : []),
      ],
    }), { tagPriority: 'high' })
  })

  // The page's h1 text where its body would otherwise draw the store's name
  // (`BUILDER_HEADING_DOCUMENTS`); empty when the page sets none.
  const heading = computed(() => settingText(page.value, 'heading'))

  return { page, sections, seoTitle, seoDescription, heading, status, error }
}
