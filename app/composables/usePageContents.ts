import type { ComputedRef } from 'vue'

/** A section of a page a link of `page_contents` leads to. */
export interface PageContentsEntry { id: string, label: string }

const headingOf = ({ props }: BuilderSection): string | undefined => [props.heading, props.title].find((text): text is string => typeof text === 'string' && text.trim() !== '')

/**
 * The sections of the page by their headings, each a place `page_contents` may
 * lead to (`Renderer` stands each in a box with its id): none where nothing on
 * the page asks for them, so any other page is drawn as it was. A section the
 * store's design does not draw is no place, nor is the one the links stand in.
 */
export function usePagePlaces(): ComputedRef<PageContentsEntry[]> {
  const sections = useHeadingSections()
  const tenantStore = useTenantStore()
  return computed(() => {
    const all = sections?.() ?? []
    if (!all.some(({ props }) => holdsType(props, 'page_contents'))) return []
    return all.flatMap((section) => {
      const label = headingOf(section)
      return label && !holdsType(section.props, 'page_contents') && resolveSectionComponent(section.componentType, tenantStore.schemaName)
        ? [{ id: `section-${section.id}`, label }]
        : []
    })
  })
}

/** The places that show nothing on screen ("Recently viewed" for a new visitor, a band whose read failed), as `Renderer` measures its box. */
export const useBlankPlaces = () => useState<Record<string, boolean>>('page-contents-blank', () => ({}))

/**
 * The places the links of `page_contents` lead to: those that show something.
 * Only the browser knows what a box shows, so one is taken away once its reader
 * has mounted, never against the server's markup.
 */
export function usePageContents(): ComputedRef<PageContentsEntry[]> {
  const places = usePagePlaces()
  const blank = useBlankPlaces()
  const mounted = useMounted()
  return computed(() => mounted.value ? places.value.filter(({ id }) => !blank.value[id]) : places.value)
}
