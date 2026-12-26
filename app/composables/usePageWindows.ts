import type { ComputedRef } from 'vue'
import { windowsWithContent } from '~~/shared/builder/windowContent'

const WINDOWS: ReadonlySet<string> = new Set(BUILDER_WINDOW_TYPES)

interface PageWindow {
  item: ElementItem
  /** The published document of the section it stands in. */
  source: BuilderFormSource | undefined
}
interface PageWindows {
  /** The windows by their node, wherever they stand: in another section, or in a tab that is closed. */
  windows: Map<string, PageWindow>
  /** The nodes a button of the page opens, beside a window's own. */
  opened: Set<string>
}

function read(lists: PageSections): PageWindows {
  const page: PageWindows = { windows: new Map(), opened: new Set() }
  const walk = (value: unknown, source: BuilderFormSource | undefined) => {
    if (typeof value !== 'object' || value === null) return
    const { type, part } = value as Partial<ElementItem>
    const id = part?.nodeId
    if (type !== undefined && WINDOWS.has(type) && id !== undefined && !page.windows.has(id)) page.windows.set(id, { item: value as ElementItem, source })
    const { window } = value as Partial<WindowButtonAction>
    if (typeof window === 'string') page.opened.add(window)
    for (const inner of Object.values(value)) walk(inner, source)
  }
  for (const section of lists.flatMap(list => list())) walk(section, section.formSource)
  return page
}

interface SharedPageWindows {
  page: ComputedRef<PageWindows>
  /** The windows with something to show on this device. */
  filled: ComputedRef<Set<string>>
}
/** One reading for every button and window of a page, made by the first that asks. */
const pages = new WeakMap<PageSections, SharedPageWindows>()

function sharedWindows(lists: PageSections): SharedPageWindows {
  const page = computed(() => read(lists))
  let opens: (window: string) => boolean
  // What a visitor closed in a window is closed there alone: it opens anew with all it holds.
  const draws = useElementDraws({ isClosed: () => false }, window => opens(window))
  const filled = computed(() => windowsWithContent(page.value.windows.keys(), (window, ask) => {
    opens = ask
    return draws.opens(page.value.windows.get(window)!.item)
  }))
  return { page, filled }
}

export function usePageWindows(closed = useClosedElements()) {
  const lists = inject(PAGE_SECTIONS, [])
  const shared = pages.get(lists) ?? sharedWindows(lists)
  pages.set(lists, shared)
  const { page, filled } = shared

  return {
    /** Whether an element draws (`useElementDraws`), a button only for a window with something to show. */
    draws: useElementDraws(closed, window => filled.value.has(window)),
    /** The window of the page whose node is `id`, if it has something to show. */
    windowOf: (id: string): ElementItem | undefined => filled.value.has(id) ? page.value.windows.get(id)?.item : undefined,
    /** The published document of the section that holds the window whose node is `id`, which a form in it is answered by, whichever section opens it. */
    sourceOf: (id: string): BuilderFormSource | undefined => page.value.windows.get(id)?.source,
    /** Whether a button of the page, beside its own, opens the window whose node is `id`. */
    isOpened: (id: string): boolean => page.value.opened.has(id),
  }
}
