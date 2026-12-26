import { STYLE_CLASSES } from '~~/shared/builder/nuxt-ui/style'
import type { ElementStyle, StyleScale } from '~~/shared/builder/nuxt-ui/style'

/** An element as `sectionProps` hands it: its settings, its parts by slot, and what it holds. */
export interface UiPart {
  /** The node's id, for canvas marking. */
  nodeId?: string
  style?: ElementStyle
  /** What the merchant put in it, in order. */
  elements?: ElementItem[]
  [setting: string]: unknown
}

/** One element of a list of them (`itemList`): its block type and its part. */
export interface ElementItem { type: string, part: UiPart }

const isImage = (value: unknown): value is ResolvedImage => typeof value === 'object' && value !== null && 'status' in value

/** Whether a setting has something to show: a picture that can be drawn, a text, an object or a list with something in it. */
export function hasContent(value: unknown): boolean {
  if (isImage(value)) return readyImage(value) !== undefined
  if (Array.isArray(value)) return value.some(hasContent)
  if (typeof value === 'object' && value !== null) return Object.entries(value).some(([name, inner]) => name !== 'nodeId' && hasContent(inner))
  return typeof value === 'string' && value.trim() !== ''
}

/** The classes of a style, by the part of the component they go on: its `ui`. */
export function styleClasses(style: ElementStyle | undefined): Record<string, string> | undefined {
  if (!style) return undefined
  return Object.fromEntries(Object.entries(style).map(([part, steps]) => [
    part,
    Object.entries(steps).flatMap(([scale, step]) => (STYLE_CLASSES[scale as StyleScale] as Record<string, string>)[step!] ?? []).join(' '),
  ]))
}

/** The setting of a grid's columns as classes: one on a phone, and as many as were chosen on a desk. */
const GRID_COLUMNS: Readonly<Record<number, string>> = {
  1: 'sm:grid-cols-1 lg:grid-cols-1',
  2: 'sm:grid-cols-2 lg:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
}
const FLOWING_COLUMNS: Readonly<Record<number, string>> = {
  1: 'md:columns-1 lg:columns-1',
  2: 'md:columns-2 lg:columns-2',
  3: 'md:columns-2 lg:columns-3',
  4: 'md:columns-2 lg:columns-4',
}
const COLUMNS: Readonly<Record<string, Readonly<Record<number, string>>>> = { page_grid: GRID_COLUMNS, page_columns: FLOWING_COLUMNS }

/** What the parts of a part hold, and what no component takes as a prop. */
const NOT_PROPS = new Set(['nodeId', 'style', 'elements', 'columns', 'target', 'rel'])

interface UiPropsContext {
  linkTo: (link: string) => string
  /** The address of a picture of the store, as wide as it will be drawn; a button has none but its avatar's. */
  pictureUrl?: (picture: ResolvedAsset, width: number) => string
  /** What draws an avatar's picture. */
  avatarPicture: unknown
  /** The names of the block's parts, which are slots and no props. */
  slots: ReadonlySet<string>
}

/** How wide a picture is asked for, by the component that draws it. */
const PICTURE_WIDTH: Readonly<Record<string, number>> = { color_mode_avatar: 256, color_mode_image: 1280 }

/**
 * An element's part as the props of its component: a link as the address it
 * goes to, a picture as one of the store's, an avatar drawn as every picture of
 * a store is, the style as the component's `ui`. Only what the merchant set is
 * there, so the design's own look stands for the rest.
 */
export function uiElementProps(type: string, part: UiPart, context: UiPropsContext): Record<string, unknown> {
  const { linkTo, pictureUrl, avatarPicture, slots } = context
  const avatar = ({ src, ...rest }: UiPart): Record<string, unknown> => {
    const picture = readyImage(src as ResolvedImage | undefined)
    return { ...rest, as: avatarPicture, ...(picture && { src: picture.path, alt: rest.alt || picture.alt }) }
  }
  const props: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(part)) {
    if (value === undefined || NOT_PROPS.has(name) || slots.has(name)) continue
    if (name === 'to') props.to = linkTo(value as string)
    else if (name === 'avatar') Object.assign(props, hasContent(value) && { avatar: avatar(value as UiPart) })
    else if (isImage(value)) {
      const picture = readyImage(value)
      if (picture && pictureUrl) props[name] = pictureUrl(picture, PICTURE_WIDTH[type] ?? 640)
    }
    else props[name] = value
  }
  if (part.target) props.target = '_blank'
  // Said to search engines; the two others are what a link that leaves the store has anyway.
  if (part.rel) props.rel = 'sponsored noopener noreferrer'
  const columns = COLUMNS[type]?.[part.columns as number]
  const ui = styleClasses(part.style)
  if (ui || columns) props.ui = { ...ui, ...(columns && { base: [columns, ui?.base] }) }
  return { ...props, ...ADAPTED[type]?.(props, part, avatar) }
}

/** The few components that take what a merchant sets in a shape of their own. */
const ADAPTED: Readonly<Record<string, (props: Record<string, unknown>, part: UiPart, avatar: (picture: UiPart) => Record<string, unknown>) => Record<string, unknown>>> = {
  avatar: (_, { src, alt }, avatar) => avatar({ src, alt }),
  // The room under a message is its buttons': without any, none is left.
  chat_message: ({ ui }, { nodeId, parts, elements, style }) => ({
    id: nodeId ?? '',
    role: 'user',
    parts: [{ type: 'text', text: parts }],
    ...(!elements?.length && { ui: { ...(ui as object), container: ['pb-0', styleClasses(style)?.container] } }),
  }),
  color_mode_image: (_, { light, dark }) => {
    const picture = readyImage(light as ResolvedImage | undefined) ?? readyImage(dark as ResolvedImage | undefined)
    return { alt: picture?.alt ?? '', width: picture?.width, height: picture?.height, loading: 'lazy', class: 'h-auto max-w-full rounded-lg' }
  },
  // Joined buttons have no second row to go to: on a narrow screen their labels are cut, never the page widened.
  field_group: ({ ui }, { style }) => ({ ui: { ...(ui as object), base: ['max-w-full *:min-w-0', styleClasses(style)?.base] } }),
  // Its logos are drawn by `Element/Logos`; on a phone they take as many rows as they need.
  page_logos: ({ ui }, { style }) => ({ items: undefined, ui: { ...(ui as object), logos: ['flex-wrap gap-y-8', styleClasses(style)?.logos] } }),
}
