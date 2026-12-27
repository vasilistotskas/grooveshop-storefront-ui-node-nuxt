import type { ComputedRef, InjectionKey, ShallowRef, VNodeChild } from 'vue'

/** The trail over a page (home, then where the page stands), as its store has it. */
export interface PageTrailState {
  /** Whether it stands at the page's own place for it: the store neither left it out (`hideTrail`) nor put it in a section that shows it (`withPlacedTrail`). */
  atTop: ComputedRef<boolean>
  /** What draws it, in the page's design: the first to say so, the page itself or its `PageTrail`. */
  crumbs: ShallowRef<(() => VNodeChild) | undefined>
}

const PAGE_TRAIL: InjectionKey<PageTrailState> = Symbol('page-trail')

/** Where the store of the page `pageKey` has its trail: at the top of every page that says nothing of it, or holds it in a section it does not take (`layoutAccepts`). Handed down to what the page draws, but by the band inside an article, which leads no page. */
export function providePageTrail(page: () => BuilderPage | null, pageKey: string): PageTrailState {
  const accepts = layoutAccepts(pageKey)
  const placed = computed(() => page()?.sections.some(({ componentType, props }) => accepts?.includes(componentType) !== false && showsTrail(props)) ?? false)
  const trail: PageTrailState = { atTop: computed(() => !placed.value && page()?.settings?.hideTrail !== true), crumbs: shallowRef() }
  if (pageKey !== 'blog-post-middle') provide(PAGE_TRAIL, trail)
  return trail
}

/** The trail of the page around, or `undefined` outside a page of the store's sections (the checkout). */
export const usePageTrail = () => inject(PAGE_TRAIL, undefined)

/** Whether a page draws its trail in its own place for it: always, outside a page of the store's sections. */
export function useTrailAtTop(): ComputedRef<boolean> {
  const trail = usePageTrail()
  return computed(() => trail?.atTop.value ?? true)
}
