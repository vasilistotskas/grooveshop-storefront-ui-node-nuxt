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

/** Whether a logo of a row has something to show: its description alone is for who cannot see it. */
export const logoDraws = ({ src, icon }: UiPart): boolean => hasContent(src) || hasContent(icon)

/** The classes of a style, by the part of the component they go on: its `ui`. */
export function styleClasses(style: ElementStyle | undefined): Record<string, string> | undefined {
  if (!style) return undefined
  return Object.fromEntries(Object.entries(style).map(([part, steps]) => [
    part,
    Object.entries(steps).flatMap(([scale, step]) => (STYLE_CLASSES[scale as StyleScale] as Record<string, string>)[step!] ?? []).join(' '),
  ]))
}

/**
 * On what holds elements in a row or a column of their own width: none is wider
 * than the room there is, so the page never scrolls sideways, and a word with no place to break breaks. Of no weight of its own
 * (`:where`), so a width the merchant chose for an element stands.
 */
export const ELEMENTS_FIT = '[:where(&>*)]:max-w-full wrap-anywhere'

/** The part of a component its own elements stand in, for one that takes them in its default slot; another's is named as the slot is (an alert's `actions`). */
const MAIN_PART: Readonly<Record<string, string>> = { container: 'base', card: 'body' }

/** The space between the elements in a place of an element, if the merchant chose one for it: `slot` is the place they are given to. */
export function elementsGap(type: string, slot: string, style: ElementStyle | undefined): string | undefined {
  const step = style?.[slot === 'default' ? MAIN_PART[type] ?? slot : slot]?.gap
  return step && (STYLE_CLASSES.gap as Record<string, string>)[step]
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

/** The part of a component its bare elements stand in, for one that gives them no width: a grid's cells have one. */
const HOLDS_AT: Readonly<Record<string, string>> = { page_columns: 'base', chip: 'root' }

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
  /** Whether anything it holds in its own place is drawn. */
  holds?: boolean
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
  const { linkTo, pictureUrl, avatarPicture, slots, holds = false } = context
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
  // Where the component itself places what it holds.
  const row = HOLDS_AT[type]
  if (row) props.ui = { ...props.ui as object, [row]: [ELEMENTS_FIT, (props.ui as Record<string, unknown> | undefined)?.[row]] }
  return { ...props, ...ADAPTED[type]?.(props, part, { avatar, holds }) }
}

/** The picture that speaks for a pair for the light and the dark pages: the light one, else the other. */
const modePicture = ({ light, dark }: UiPart) => readyImage(light as ResolvedImage | undefined) ?? readyImage(dark as ResolvedImage | undefined)

/** Their addresses: one that is missing, or gone from the library, is the other's, so no page is left without a picture. */
const inBothModes = ({ light, dark }: Record<string, unknown>) => ({ light: light ?? dark, dark: dark ?? light })

/** The few components that take what a merchant sets in a shape of their own. */
const ADAPTED: Readonly<Record<string, (props: Record<string, unknown>, part: UiPart, drawn: { avatar: (picture: UiPart) => Record<string, unknown>, holds: boolean }) => Record<string, unknown>>> = {
  // Side by side while the text keeps the room to be read; past that its buttons go under it, with the one that closes it beside them.
  alert: ({ ui }, { orientation, style }) => {
    if (orientation !== 'horizontal') return {}
    const chosen = styleClasses(style)
    return { ui: { ...(ui as object), root: ['flex-wrap', chosen?.root], wrapper: ['flex-[1_1_--spacing(48)]', chosen?.wrapper], actions: ['max-w-full flex-nowrap *:first:w-auto *:first:min-w-0', chosen?.actions] } }
  },
  avatar: (_, { src, alt }, { avatar }) => avatar({ src, alt }),
  // Nuxt UI lays them from the last to the first, so the rows go from the bottom up to be read from the top down.
  avatar_group: ({ ui }, { style }) => ({ ui: { ...(ui as object), root: ['max-w-full flex-wrap-reverse gap-y-1', styleClasses(style)?.root] } }),
  // The room under a message is its buttons': with none drawn, none is left.
  chat_message: ({ ui }, { nodeId, parts, style }, { holds }) => ({
    id: nodeId ?? '',
    role: 'user',
    parts: [{ type: 'text', text: parts }],
    ...(!holds && { ui: { ...(ui as object), container: ['pb-0', styleClasses(style)?.container] } }),
  }),
  color_mode_avatar: (props, part) => ({ ...inBothModes(props), alt: part.alt || modePicture(part)?.alt }),
  color_mode_image: (props, part) => {
    const picture = modePicture(part)
    return { ...inBothModes(props), alt: picture?.alt ?? '', width: picture?.width, height: picture?.height, loading: 'lazy', class: 'h-auto max-w-full rounded-lg' }
  },
  // Joined buttons have no second row to go to: on a narrow screen each gets narrower and its label takes more lines.
  field_group: ({ ui }, { style }) => ({ ui: { ...(ui as object), base: ['max-w-full *:min-w-0', styleClasses(style)?.base] } }),
  // Its label breaks where it must, and leaves the line on both sides of it something to show. A vertical one is as tall as the row it stands in, and in a place without one as tall as a line of text.
  separator: ({ ui }, { orientation, style }) => {
    const chosen = styleClasses(style)
    return { ui: {
      ...(ui as object),
      ...(orientation === 'vertical'
        ? { root: ['h-auto min-h-6 self-stretch', chosen?.root], border: ['h-auto grow', chosen?.border] }
        : { container: ['max-w-4/5 shrink-0 whitespace-normal', chosen?.container] }),
    } }
  },
  // A link over the whole of it is named by the name alone: without one it would be a link with no name.
  user: ({ to }, { name }) => ({ to: hasContent(name) ? to : undefined }),
  // Its logos are drawn by `Element/Logos`; on a phone they take as many rows as they need.
  page_logos: ({ ui }, { style }) => ({ items: undefined, ui: { ...(ui as object), logos: ['flex-wrap gap-y-8', styleClasses(style)?.logos] } }),
}
