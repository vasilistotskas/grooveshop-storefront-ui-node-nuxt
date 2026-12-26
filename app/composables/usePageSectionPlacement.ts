import type { ComputedRef, InjectionKey } from 'vue'

/**
 * Where a page's layout is drawn, handed from the host page to the
 * sections inside it. `top` leads the page: its first image is the LCP,
 * so a hero loads it eagerly, preloaded, at high priority. `below-content`
 * is a layout under the page's own content (the bands under a blog post):
 * the same hints would pull a below-the-fold image ahead of the page's
 * real LCP, so its sections load normally and lazily. `above-header` is the
 * store's sections over its header, the first thing on every page: their
 * pictures are asked for at once (`usePictureLoading`), without the page's
 * LCP hints, which stay its own hero's.
 */
export type PageSectionPlacement = 'top' | 'above-header' | 'below-content'

const PAGE_SECTION_PLACEMENT: InjectionKey<PageSectionPlacement> = Symbol('page-section-placement')

export function providePageSectionPlacement(placement: PageSectionPlacement) {
  provide(PAGE_SECTION_PLACEMENT, placement)
}

const RECORD_HEADING: InjectionKey<true> = Symbol('record-heading')

/** Says that the page's h1 is its record's own (a product's name, an article's title), wherever the store's sections stand. */
export function provideRecordHeading() {
  provide(RECORD_HEADING, true)
}

const HEADING_SECTIONS: InjectionKey<() => readonly BuilderSection[]> = Symbol('heading-sections')

/** Hands a page's sections to its heroes, of which only the first with a heading has the page's h1 (`headingSection`). */
export function provideHeadingSections(sections: () => readonly BuilderSection[]) {
  provide(HEADING_SECTIONS, sections)
}

/** The sections of the page an element or a section stands in, where its host hands them down. */
export const useHeadingSections = () => inject(HEADING_SECTIONS, undefined)

/** The element of a hero's heading: the page's h1, but under another hero that has it and on the page of a record, which has its own. */
export function useHeroHeading(): ComputedRef<'h1' | 'h2'> {
  const record = inject(RECORD_HEADING, false)
  const sections = useHeadingSections()
  const drawn = useTrackingSection()
  return computed(() => record || (sections && drawn && headingSection(sections())?.id !== drawn().section.id) ? 'h2' : 'h1')
}

/** How a picture the store placed in a section is loaded: at once over the header, where it is on screen as the page opens, else as it nears the screen. */
export function usePictureLoading(): 'eager' | 'lazy' {
  return inject(PAGE_SECTION_PLACEMENT, 'top') === 'above-header' ? 'eager' : 'lazy'
}

/** Whether the enclosing layout leads its page: a layout drawn outside a host leads. */
export function useLeadsPage(): boolean {
  return inject(PAGE_SECTION_PLACEMENT, 'top') === 'top'
}
