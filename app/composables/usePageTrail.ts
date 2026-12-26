import type { ComputedRef, InjectionKey, ShallowRef, VNodeChild } from 'vue'

/** The trail over a page (home, then where the page stands), as its store has it. */
export interface PageTrailState {
  /** Whether it stands at the page's own place for it: the store neither left it out (`hideTrail`) nor put it in a section. */
  atTop: ComputedRef<boolean>
  /** Whether a section of the page holds it (the `page_trail` element). */
  placed: ComputedRef<boolean>
  /** What draws it, in the page's design: the first to say so, the page itself or its `PageTrail`. */
  crumbs: ShallowRef<(() => VNodeChild) | undefined>
}

const PAGE_TRAIL: InjectionKey<PageTrailState> = Symbol('page-trail')

/** Where the store of a page has its trail: at the top of every page that says nothing of it. Handed down to what the page draws, but by a band that leads no page. */
export function providePageTrail(page: () => BuilderPage | null, leads: boolean): PageTrailState {
  const placed = computed(() => page()?.sections.some(({ props }) => holdsElementType(props, 'page_trail')) ?? false)
  const trail: PageTrailState = { placed, atTop: computed(() => !placed.value && page()?.settings?.hideTrail !== true), crumbs: shallowRef() }
  if (leads) provide(PAGE_TRAIL, trail)
  return trail
}

/** The trail of the page around, or `undefined` outside a page of the store's sections (the cart). */
export const usePageTrail = () => inject(PAGE_TRAIL, undefined)
