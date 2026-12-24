import type { ComputedRef, InjectionKey } from 'vue'

/**
 * What a page tells its anchor (the section that is its working part): the
 * page's sections, the anchor among them, and where it stands. The anchor
 * gives way to them: a hero owns the page's heading, a band the opening hours.
 */
interface PageAnchorPlace {
  sections: ComputedRef<BuilderSection[]>
  position: ComputedRef<number>
}

const PAGE_ANCHOR: InjectionKey<PageAnchorPlace> = Symbol('page-anchor')

/** The page's sections with its anchor among them (`withPageAnchor`), handed to the anchor. */
export function providePageAnchor(sections: () => readonly BuilderSection[], anchor: string): ComputedRef<BuilderSection[]> {
  const drawn = computed(() => withPageAnchor(sections(), anchor))
  provide(PAGE_ANCHOR, {
    sections: drawn,
    position: computed(() => drawn.value.findIndex(({ componentType }) => componentType === anchor)),
  })
  return drawn
}

/** The place of the anchor that asks: alone on its page when no page says otherwise. */
export function usePageAnchor(): PageAnchorPlace {
  return inject(PAGE_ANCHOR, () => ({ sections: computed(() => []), position: computed(() => 0) }), true)
}
