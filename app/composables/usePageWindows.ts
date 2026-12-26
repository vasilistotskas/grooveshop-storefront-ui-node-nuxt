import type { ComponentInternalInstance, InjectionKey } from 'vue'

type PageSections = (() => readonly BuilderSection[])[]
const SECTIONS: InjectionKey<PageSections> = Symbol('page-sections')
/** A page may be made of two documents (an article's, and the one inside its text): one list for each component that draws them. */
const pages = new WeakMap<ComponentInternalInstance, PageSections>()

/** Lets what a page draws find a window that stands anywhere on it (`usePageWindows`). */
export function providePageSections(sections: () => readonly BuilderSection[]): void {
  const page = getCurrentInstance()!
  const lists = pages.get(page) ?? []
  lists.push(sections)
  pages.set(page, lists)
  provide(SECTIONS, lists)
}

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
  const lists = inject(SECTIONS, [])
  return {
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
