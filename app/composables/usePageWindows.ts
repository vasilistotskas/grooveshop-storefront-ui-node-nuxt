const WINDOWS: ReadonlySet<string> = new Set(BUILDER_WINDOW_TYPES)

function windowIn(value: unknown, id: string): ElementItem | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { type, part } = value as Partial<ElementItem>
  if (type !== undefined && WINDOWS.has(type) && part?.nodeId === id) return value as ElementItem
  for (const inner of Object.values(value)) {
    const found = windowIn(inner, id)
    if (found) return found
  }
  return undefined
}

const isOpenedIn = (value: unknown, id: string): boolean => typeof value === 'object' && value !== null
  && ((value as WindowButtonAction).window === id || Object.values(value).some(inner => isOpenedIn(inner, id)))

export function usePageWindows() {
  const lists = inject(PAGE_SECTIONS, [])
  return {
    /** The published document of the section that holds the window whose node is `id`, which a form in it is answered by, whichever section opens it. */
    sourceOf(id: string): BuilderFormSource | undefined {
      return lists.flatMap(list => list()).find(section => windowIn(section, id))?.formSource
    },
    /** The window of the page whose node is `id`, wherever it stands: in another section, or in a tab that is closed. */
    windowOf(id: string): ElementItem | undefined {
      for (const list of lists) {
        const found = windowIn(list(), id)
        if (found) return found
      }
      return undefined
    },
    /** Whether a button of the page, beside its own, opens the window whose node is `id`. */
    isOpened: (id: string): boolean => lists.some(list => isOpenedIn(list(), id)),
  }
}
