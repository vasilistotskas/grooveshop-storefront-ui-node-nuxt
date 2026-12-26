import { BUILDER_WINDOW_TYPES } from '../constants/builderWindows'
import type { BlockDefinition, BuilderDocument, BuilderNode } from '../types/builder'
import { hasVisibleContent } from '../utils/translations'
import type { UiElementData } from './nuxt-ui/data'
import elements from './nuxt-ui/elements.json'
import { parsePointer } from './pointers'
import { TRIGGER_SLOT, staticChildId } from './staticParts'
import { parseVersionedType } from './upgrade'

const WINDOWS: ReadonlySet<string> = new Set(BUILDER_WINDOW_TYPES)
const typeOf = (node: BuilderNode) => parseVersionedType(node.type)?.type ?? ''
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const shown = (node: BuilderNode): [string, BuilderNode][] => (node.blockOrder ?? []).flatMap((id) => {
  const child = node.blocks?.[id]
  return child && !child.disabled ? [[id, child]] : []
})

/** Whether a setting holds something: words, a record that is there, a number, a link. */
const given = (value: unknown): boolean => typeof value === 'string'
  ? value.trim() !== ''
  : isRecord(value) ? !('status' in value) || value.status === 'ok' ? Object.values(value).some(given) : false : value !== undefined

const ELEMENTS = elements.elements as unknown as Readonly<Record<string, UiElementData | undefined>>
const NEEDS = Object.fromEntries(Object.entries(elements.elements as unknown as Record<string, UiElementData>)
  .flatMap(([type, element]) => [[type, element.needs], ...Object.entries(element.items ?? {}).map(([item, { needs }]) => [item, needs])])) as Readonly<Record<string, UiElementData['needs'] | undefined>>
/** What the platform's own elements are drawn from, but prose and a form (`says`). The store fills the last five, so only the page knows whether there is something: a menu, posts, a second language. The page's trail is none: it never stands in a window (`withPlacedTrail`). */
const OWN_NEEDS: Readonly<Record<string, UiElementData['needs']>> = {
  button: ['label', 'action'],
  image: ['image', 'mobileImage'],
  blog_posts: 'always',
  language_select: 'always',
  page_contents: 'always',
  search: 'always',
  store_menu: 'always',
}

/** Whether a field of a form asks something, as the page has it (`storeFormAsks`): it has words, and a choice something to choose. */
const asks = (node: BuilderNode): boolean => {
  const element = ELEMENTS[typeOf(node)]
  return element?.field === true && given(node.settings.label) && (!element.items || shown(node).some(([, option]) => given(option.settings.label)))
}

/** Whether an element says something, or anything in it does. Where the page knows better (a picture for a phone alone), it is the page that decides (`useElementDraws`): never stricter than it. */
const says = (node: BuilderNode): boolean => {
  if (typeOf(node) === 'text') return hasVisibleContent(node.settings.content as string | undefined)
  // Its button and its small texts alone draw no form.
  if (typeOf(node) === 'form') return shown(node).some(([, child]) => asks(child))
  const needs = OWN_NEEDS[typeOf(node)] ?? NEEDS[typeOf(node)] ?? []
  return needs === 'always' || needs.some(name => given(node.settings[name])) || shown(node).some(([, child]) => says(child))
}

/** Whether the window `id` has a name, and anything under it beside its own button: a line of text, or something in it or in its foot that says something. */
export const windowOpens = (id: string, node: BuilderNode): boolean => given(node.settings.title)
  && (given(node.settings.description) || shown(node).some(([childId, child]) => childId !== staticChildId(id, TRIGGER_SLOT) && says(child)))

/** The ids of the windows a visitor of the page can open: neither hidden nor in something hidden, with something to show. */
function windowsOf(document: BuilderDocument): Set<string> {
  const found = new Set<string>()
  const walk = (id: string, node: BuilderNode) => {
    if (WINDOWS.has(typeOf(node)) && windowOpens(id, node)) found.add(id)
    for (const [childId, child] of shown(node)) walk(childId, child)
  }
  for (const id of document.order) {
    const section = document.sections[id]
    if (section && !section.disabled) walk(id, section)
  }
  return found
}

/** `settings` with the action at `segments` changed by `change`, which is given its settings. */
function changedAction(settings: Record<string, unknown>, segments: readonly string[], change: (action: Record<string, unknown>) => Record<string, unknown>): Record<string, unknown> {
  const [head, ...rest] = segments as [string, ...string[]]
  const value = settings[head]
  if (!isRecord(value)) return settings
  const next = rest.length > 0 ? changedAction(value, rest, change) : change(value)
  return next === value ? settings : { ...settings, [head]: next }
}

/** `node` with the window each of its own actions opens as `target` gives it for the one it names: another, or none. What it holds is left alone. */
export function withWindowTargets(node: BuilderNode, registry: ReadonlyMap<string, BlockDefinition>, target: (id: string) => string | undefined): BuilderNode {
  const actions = registry.get(typeOf(node))?.actions ?? []
  const settings = actions.reduce((settings, pointer) => changedAction(settings, parsePointer(pointer), (action) => {
    if (typeof action.window !== 'string') return action
    const next = target(action.window)
    if (next === action.window) return action
    const { window: _, ...rest } = action
    return next === undefined ? rest : { ...rest, window: next }
  }), node.settings)
  return settings === node.settings ? node : { ...node, settings }
}

/**
 * The document with every button that opens a window left without it when
 * there is none to open: removed, hidden, empty, no window at all, or the one
 * the button stands in, which is open already. The action itself stays, so its
 * button draws nothing (`readyButtonAction`), and the editor's preview says why.
 */
export function withoutLostWindows(document: BuilderDocument, registry: ReadonlyMap<string, BlockDefinition>): BuilderDocument {
  const there = windowsOf(document)
  const walk = (id: string, node: BuilderNode, around: readonly string[]): BuilderNode => {
    const own = withWindowTargets(node, registry, target => there.has(target) && !around.includes(target) ? target : undefined)
    const inside = WINDOWS.has(typeOf(node)) ? [...around, id] : around
    return own.blocks ? { ...own, blocks: Object.fromEntries(Object.entries(own.blocks).map(([childId, child]) => [childId, walk(childId, child, inside)])) } : own
  }
  return { ...document, sections: Object.fromEntries(Object.entries(document.sections).map(([id, node]) => [id, walk(id, node, [])])) }
}
