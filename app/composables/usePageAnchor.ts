import type { ComputedRef, InjectionKey } from 'vue'

/**
 * What a page tells its anchor (the section that is its working part): the
 * page's sections, the anchor among them, where it stands, and the heading it
 * draws (`anchorHeading`; none under a hero, which has the page's; always the
 * h1 on a record's page, whose name it is). The anchor
 * gives way to a band with the opening hours too.
 */
interface PageAnchorPlace {
  sections: ComputedRef<BuilderSection[]>
  position: ComputedRef<number>
  heading: ComputedRef<'h1' | 'h2' | undefined>
}

const PAGE_ANCHOR: InjectionKey<PageAnchorPlace> = Symbol('page-anchor')

/** The sections of the page `pageType` with its anchor among them (`withPageAnchor`), handed to the anchor. */
export function providePageAnchor(sections: () => readonly BuilderSection[], pageType: AnchoredPageType): ComputedRef<BuilderSection[]> {
  const anchor = PAGE_ANCHORS[pageType]
  const record = layoutRecordKind(pageType) !== undefined
  if (record) provideRecordHeading()
  const drawn = computed(() => withPageAnchor(sections(), anchor))
  const position = computed(() => drawn.value.findIndex(({ componentType }) => componentType === anchor))
  provide(PAGE_ANCHOR, {
    sections: drawn,
    position,
    heading: computed(() => record ? 'h1' : anchorHeading(drawn.value, position.value)),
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

/** The place of the anchor that asks: alone on its page when no page says otherwise. */
export function usePageAnchor(): PageAnchorPlace {
  return inject(PAGE_ANCHOR, () => ({
    sections: computed(() => []),
    position: computed(() => 0),
    heading: computed(() => 'h1' as const),
  }), true)
}
