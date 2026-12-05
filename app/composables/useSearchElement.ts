/** A `search` element's settings as its section receives them (`sectionProps`). */
export interface SearchElementProps {
  placeholder?: string
}

/** A search field as a section draws it. */
export interface SearchElement {
  slot: string
  placeholder?: string
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `search` elements one way for every section and design:
 * its optional custom placeholder and canvas mark (`useBuilderPartMark`). A
 * hidden part (none given) draws nothing.
 */
export function useSearchElement(): (slot: string, part: SearchElementProps | undefined) => SearchElement | undefined {
  const mark = useBuilderPartMark()
  return (slot, part) => {
    if (!part) return undefined
    return {
      slot,
      ...(part.placeholder && { placeholder: part.placeholder }),
      mark: mark(slot),
    }
  }
}
