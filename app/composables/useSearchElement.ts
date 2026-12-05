/** A `search` element's settings as its section receives them (`sectionProps`). */
export interface SearchElementProps {
  /** The part's node id, given by `sectionProps` for canvas marking. */
  nodeId?: string
  placeholder?: string
}

/** A search field as a section draws it. */
export interface SearchElement {
  placeholder?: string
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `search` elements one way for every section and design:
 * its optional custom placeholder and canvas mark (`useBuilderPartMark`). A
 * hidden part (none given) draws nothing.
 */
export function useSearchElement(): (part: SearchElementProps | undefined) => SearchElement | undefined {
  const mark = useBuilderPartMark()
  return (part) => {
    if (!part) return undefined
    return {
      ...(part.placeholder && { placeholder: part.placeholder }),
      mark: mark(part),
    }
  }
}
