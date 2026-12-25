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

/** What a page tells its own drawing of its anchor: the heading it draws, and whether a section of the store is right above or below it. */
export interface PageDrawingProps {
  heading: 'h1' | 'h2' | undefined
  above: boolean
  below: boolean
}
type PageDrawingSlot = (props: PageDrawingProps) => unknown

const PAGE_DRAWING: InjectionKey<() => PageDrawingSlot> = Symbol('page-drawing')

/**
 * Hands the page's own drawing of its anchor, a slot of the page's file, to the
 * section that stands for it (`Storefront/SavedPage`'s `PageDrawing`). The page
 * keeps its data, its texts and its markup in one file, and a store can still
 * put sections around it.
 */
export function providePageDrawing(drawing: () => PageDrawingSlot): void {
  provide(PAGE_DRAWING, drawing)
}

/** The drawing of the page around. An anchor drawn where no page draws it has nothing to show and fails. */
export function usePageDrawing(): () => PageDrawingSlot {
  const drawing = inject(PAGE_DRAWING, undefined)
  if (!drawing) throw new Error('The working part of a page was drawn on a page that does not draw it')
  return drawing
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
