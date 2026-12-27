import type { ComputedRef, InjectionKey } from 'vue'

/**
 * What a page tells its anchor (the section that is its working part): the
 * page's sections, the anchor among them, where it stands, and the heading it
 * draws (`anchorHeading`; none under a hero, which has the page's; always the
 * h1 on a page with no address of its own: a record's, whose name it is, a
 * message's, whose news it is). The anchor
 * gives way to a band with the opening hours too.
 */
interface PageAnchorPlace {
  pageType: AnchoredPageType | undefined
  sections: ComputedRef<BuilderSection[]>
  position: ComputedRef<number>
  heading: ComputedRef<'h1' | 'h2' | undefined>
}

const PAGE_ANCHOR: InjectionKey<PageAnchorPlace> = Symbol('page-anchor')

/** The sections of the page `pageType` that it takes (`layoutAccepts`) with its anchor among them (`withPageAnchor`), handed to the anchor. */
export function providePageAnchor(sections: () => readonly BuilderSection[], pageType: AnchoredPageType): ComputedRef<BuilderSection[]> {
  const anchor = PAGE_ANCHORS[pageType]
  const ownsHeading = staticLayoutPath(pageType) === undefined
  if (ownsHeading) provideRecordHeading()
  const accepts = layoutAccepts(pageType)
  const drawn = computed(() => withPageAnchor(sections().filter(({ componentType }) => componentType === anchor || accepts?.includes(componentType) !== false), anchor))
  const position = computed(() => drawn.value.findIndex(({ componentType }) => componentType === anchor))
  provide(PAGE_ANCHOR, {
    pageType,
    sections: drawn,
    position,
    heading: computed(() => ownsHeading ? 'h1' : anchorHeading(drawn.value, position.value)),
  })
  return drawn
}

/**
 * The store's sections above and below an anchor the page draws in its own
 * markup, between them (a blog post's article, whose bands stand inside the
 * article's own frame), and the section that stands for the anchor.
 */
export function useSectionsAroundAnchor(sections: () => readonly BuilderSection[], pageType: AnchoredPageType) {
  const drawn = providePageAnchor(sections, pageType)
  const position = computed(() => drawn.value.findIndex(({ componentType }) => componentType === PAGE_ANCHORS[pageType]))
  return {
    above: computed(() => drawn.value.slice(0, position.value)),
    anchor: computed(() => drawn.value[position.value]!),
    below: computed(() => drawn.value.slice(position.value + 1)),
  }
}

const isAnchorOf = (place: PageAnchorPlace, section: BuilderSection) => place.sections.value[place.position.value]?.id === section.id

/** The page type a section is drawn on, when that page has an anchor. */
export function useAnchoredPageType(): AnchoredPageType | undefined {
  return inject(PAGE_ANCHOR, undefined)?.pageType
}

/** Whether a section is the anchor of the page it is drawn on, and not another page's. */
export function useIsPageAnchor(section: () => BuilderSection): ComputedRef<boolean> {
  const place = inject(PAGE_ANCHOR, undefined)
  return computed(() => place !== undefined && isAnchorOf(place, section()))
}

/**
 * The place of the anchor that asks: alone on its page when no page says
 * otherwise. Another page's anchor has none and fails, before it takes this
 * page's title and draws a second h1.
 */
export function usePageAnchor(): PageAnchorPlace {
  const place = inject(PAGE_ANCHOR, () => ({
    pageType: undefined,
    sections: computed(() => []),
    position: computed(() => 0),
    heading: computed(() => 'h1' as const),
  }), true)
  const drawn = useTrackingSection()?.().section
  if (drawn && place.sections.value.length > 0 && !isAnchorOf(place, drawn)) {
    throw new Error(`${drawn.componentType} was drawn on a page whose working part it is not`)
  }
  return place
}
