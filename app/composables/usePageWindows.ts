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

export function usePageWindows(closed = useClosedElements()) {
  const lists = inject(PAGE_SECTIONS, [])
  // A target can itself hold buttons. Follow each path only until it
  // reaches real content or comes back to a window already on the path.
  const visiting = new Set<string>()
  const draws = useElementDraws(closed, id => !!windowOf(id))

  /** A window anywhere on the page with something to show on this device. */
  function windowOf(id: string): ElementItem | undefined {
    if (visiting.has(id)) return undefined
    for (const list of lists) {
      const found = windowIn(list(), id)
      if (!found) continue
      visiting.add(id)
      try {
        return draws.opens(found) ? found : undefined
      }
      finally {
        visiting.delete(id)
      }
    }
    return undefined
  }

  return {
    draws,
    windowOf,
    /** The published document of the section that holds the window whose node is `id`, which a form in it is answered by, whichever section opens it. */
    sourceOf(id: string): BuilderFormSource | undefined {
      return lists.flatMap(list => list()).find(section => windowIn(section, id))?.formSource
    },
    /** Whether a button of the page, beside its own, opens the window whose node is `id`. */
    isOpened: (id: string): boolean => lists.some(list => isOpenedIn(list(), id)),
  }
}
