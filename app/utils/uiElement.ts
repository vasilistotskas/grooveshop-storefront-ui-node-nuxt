import type { ButtonProps } from '@nuxt/ui'
import { LOOK_CLASSES } from '~~/shared/builder/nuxt-ui/look'
import type { LookToken, UiLook } from '~~/shared/builder/nuxt-ui/look'

/** A generated element as `sectionProps` hands it: its settings, its parts and its children. */
export interface UiPart {
  nodeId?: string
  style?: UiLook
  /** Its own children, for a container. */
  elements?: UiItem[]
  [setting: string]: unknown
}

export interface UiItem { type: string, part: UiPart }

/** What a component is given that is not one of its props. */
const NOT_PROPS = new Set(['nodeId', 'style', 'elements', 'newTab', 'trigger'])

/**
 * What our pages need a component to do that it does not do by default: a
 * tab's or an accordion's closed content is in the page's HTML, so a search
 * engine and the browser's "find" reach it.
 */
const DEFAULTS: Readonly<Record<string, Record<string, unknown>>> = {
  accordion: { unmountOnHide: false },
  collapsible: { unmountOnHide: false },
  tabs: { unmountOnHide: false },
}

export function uiLookClasses(look: UiLook | undefined): Record<string, string> | undefined {
  if (!look) return undefined
  return Object.fromEntries(Object.entries(look).map(([part, tokens]) => [
    part,
    Object.entries(tokens).map(([token, step]) => (LOOK_CLASSES[token as LookToken] as Record<string, string>)[step!] ?? '').join(' '),
  ]))
}

const isResolvedImage = (value: unknown): value is ResolvedImage => typeof value === 'object' && value !== null && 'status' in value

/** A setting as the component takes it: a picture as its path, a small object with its own picture as one. */
function propValue(value: unknown): unknown {
  if (isResolvedImage(value)) return readyImage(value)?.path
  if (Array.isArray(value) || typeof value !== 'object' || value === null) return value
  return Object.fromEntries(Object.entries(value).map(([name, inner]) => [name, propValue(inner)]))
}

function propsOf(part: UiPart, linkTo: (link: string) => string, slots: ReadonlySet<string>): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(part)) {
    if (NOT_PROPS.has(name) || slots.has(name) || value === undefined) continue
    if (name === 'to') props.to = linkTo(value as string)
    else if (name === 'target') props.target = value ? '_blank' : undefined
    else if (Array.isArray(value) && value.some(item => typeof item === 'object')) props[name] = value.map(item => ({ ...propsOf(item as UiPart, linkTo, slots), nodeId: (item as UiPart).nodeId, elements: (item as UiPart).elements }))
    else props[name] = propValue(value)
  }
  const ui = uiLookClasses(part.style)
  return ui ? { ...props, ui } : props
}

/** The few components whose items are a program's objects: a table's rows by column. */
const ADAPTERS: Readonly<Record<string, (props: Record<string, unknown>) => Record<string, unknown>>> = {
  table: ({ columns, data, ...props }) => {
    const heads = (columns ?? []) as { label?: string }[]
    return {
      ...props,
      columns: heads.map(({ label }, at) => ({ id: `c${at}`, accessorKey: `c${at}`, header: label ?? '' })),
      data: ((data ?? []) as { cells?: string[] }[]).map(({ cells }) => Object.fromEntries(heads.map((_, at) => [`c${at}`, cells?.[at] ?? '']))),
    }
  },
}

/** Everything a generated element's component is given. */
export function uiElementProps(type: string, part: UiPart, linkTo: (link: string) => string, slots: ReadonlySet<string>): Record<string, unknown> {
  const props = { ...DEFAULTS[type], ...propsOf(part, linkTo, slots) }
  const adapted = ADAPTERS[type]?.(props) ?? props
  // The dimensions an overlay opens in are one object of the component's.
  const { side, align, ...rest } = adapted
  return (side || align) && ['popover', 'tooltip', 'dropdown_menu'].includes(type) ? { ...rest, content: { side, align } } : adapted
}

export type UiTrigger = Pick<ButtonProps, 'label' | 'color' | 'variant' | 'size' | 'icon'>
