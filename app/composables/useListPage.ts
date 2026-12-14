interface ListPageState {
  path: string
  page: number
}

const LIST_PAGE_STATE_KEY = 'list-page'

/**
 * The current page of a paginated public list (`?page=`, 1 when absent or
 * invalid) and its canonical page for the head pipeline (`useCanonicalListPage`).
 *
 * Only a paginated public list calls this composable, so only paginated lists
 * keep `?page` in their canonical, `og:url` and hreflang alternates (from
 * page 2 on). Non-list pages never call it, so their head strips the query.
 * When `filtered` is true (a filter or non-default sort is active), the list
 * still renders the requested page, while the head's canonical points at
 * page 1 of the unfiltered list.
 */
export function useListPage(filtered: MaybeRefOrGetter<boolean> = false) {
  const route = useRoute()
  const state = useState<ListPageState | null>(LIST_PAGE_STATE_KEY, () => null)
  const page = computed(() => pageOfQuery(route.query))
  const canonicalPage = computed(() => (toValue(filtered) ? 1 : page.value))
  const ownerRouteName = route.name

  watch(
    [() => route.path, canonicalPage],
    ([path, targetPage]) => {
      // During a client navigation to a different route (e.g. `/blog` → `/contact`),
      // a leaving async list component may still be mounted while `route.path`
      // already names the destination; never mark another route as a list.
      if (ownerRouteName && route.name !== ownerRouteName) return
      state.value = { path, page: targetPage }
    },
    { immediate: true },
  )

  return page
}

/**
 * The page number the head pipeline (`useDocumentLocales`, `setupPageHeader`)
 * puts in the canonical, `og:url` and hreflang alternates: the page recorded
 * by `useListPage` when it belongs to the current `route.path`, else 1.
 */
export function useCanonicalListPage() {
  const route = useRoute()
  const state = useState<ListPageState | null>(LIST_PAGE_STATE_KEY, () => null)
  return computed(() => (state.value?.path === route.path ? state.value.page : 1))
}
