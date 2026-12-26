import type { ComputedRef } from 'vue'

/** A section of a page a link of `page_contents` leads to. */
export interface PageContentsEntry { id: string, label: string }

/** Whether a section holds an element of `type`, at any depth. */
export const holdsElementType = (value: unknown, type: string): boolean => typeof value === 'object' && value !== null
  && ((value as Partial<ElementItem>).type === type || Object.values(value).some(inner => holdsElementType(inner, type)))
const headingOf = ({ props }: BuilderSection): string | undefined => [props.heading, props.title].find((text): text is string => typeof text === 'string' && text.trim() !== '')

/**
 * The sections of the page by their headings, for the `page_contents` element
 * and for the places it leads to: none where nothing on the page asks for them,
 * so any other page is drawn as it was. A section the store's design does not
 * draw is no place, nor is the one the links stand in.
 */
export function usePageContents(): ComputedRef<PageContentsEntry[]> {
  const sections = useHeadingSections()
  const tenantStore = useTenantStore()
  return computed(() => {
    const all = sections?.() ?? []
    if (!all.some(({ props }) => holdsElementType(props, 'page_contents'))) return []
    return all.flatMap((section) => {
      const label = headingOf(section)
      return label && !holdsElementType(section.props, 'page_contents') && resolveSectionComponent(section.componentType, tenantStore.schemaName)
        ? [{ id: `section-${section.id}`, label }]
        : []
    })
  })
}
