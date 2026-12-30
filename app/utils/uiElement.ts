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

/** Whether a setting has something to show: a picture that can be drawn, a text, a number, an object or a list with something in it. */
export function hasContent(value: unknown): boolean {
  if (isImage(value)) return readyImage(value) !== undefined
  if (Array.isArray(value)) return value.some(hasContent)
  if (typeof value === 'object' && value !== null) return Object.entries(value).some(([name, inner]) => !['nodeId', 'place'].includes(name) && hasContent(inner))
  return typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')
}

/** Whether the node `id` is `part` or stands anywhere in it. */
export const holdsNode = (part: unknown, id: string): boolean => typeof part === 'object' && part !== null
  && ((part as UiPart).nodeId === id || Object.values(part).some(inner => holdsNode(inner, id)))

/** Whether a section holds an element that `is` what is looked for, at any depth. */
const holdsElement = (value: unknown, is: (element: Partial<ElementItem>) => boolean): boolean => typeof value === 'object' && value !== null
  && (is(value as Partial<ElementItem>) || Object.values(value).some(inner => holdsElement(inner, is)))
/** Whether a section holds an element of `type`. */
export const holdsType = (value: unknown, type: string): boolean => holdsElement(value, element => element.type === type)
/** Whether a section shows the page's trail: the element the server marked (`withPlacedTrail`). */
export const showsTrail = (value: unknown): boolean => holdsElement(value, ({ type, part }) => type === 'page_trail' && part?.placed === true)

/** What a point of a chart says for a series. */
export const chartNumber = (point: UiPart, series: UiPart | undefined) => (point.values as Record<string, number | undefined> | undefined)?.[`v${(series?.place as number) + 1}`]
/** The one series a ring shows: the first with a name. */
export const ringSeries = (chart: UiPart) => (chart.categories as UiPart[] | undefined)?.find(({ label }) => hasContent(label))
/** Whether a point has a part in a ring: more than nothing, since there is no drawing of less. */
export const ringShare = (chart: UiPart, point: UiPart) => (chartNumber(point, ringSeries(chart)) ?? 0) > 0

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
const MAIN_PART: Readonly<Record<string, string>> = { container: 'base', card: 'body', carousel: 'container', marquee: 'content' }

/** The space between the elements in a place of an element, if the merchant chose one for it: `slot` is the place they are given to. */
export function elementsGap(type: string, slot: string, style: ElementStyle | undefined): string | undefined {
  const step = style?.[slot === 'default' ? MAIN_PART[type] ?? slot : slot]?.gap
  return step && (STYLE_CLASSES.gap as Record<string, string>)[step]
}

/** What the parts of a part hold, and what no component takes as a prop. */
const NOT_PROPS = new Set(['nodeId', 'style', 'elements', 'columns', 'target', 'rel'])

export interface UiPropsContext {
  linkTo: (link: string) => string
  /** The address of a picture of the store, as wide as it will be drawn; a button has none but its avatar's. */
  pictureUrl?: (picture: ResolvedAsset, width: number) => string
  /** What draws an avatar's picture. */
  avatarPicture: unknown
  /** The names of the block's parts, which are slots and no props. */
  slots: ReadonlySet<string>
  /** The mark of an avatar's letters, a setting of the element or the item `part` (`useBuilderMark`). */
  avatarText?: (part: UiPart) => Record<string, string | undefined>
}

/** How wide a picture is asked for, by the component that draws it. */
const PICTURE_WIDTH: Readonly<Record<string, number>> = { color_mode_avatar: 256, color_mode_image: 1280 }

/** An avatar drawn as every picture of a store is. */
export function avatarProps({ src, ...rest }: UiPart, as: unknown, text: Record<string, string | undefined> = {}): Record<string, unknown> {
  const picture = readyImage(src as ResolvedImage | undefined)
  return { ...rest, as, ...(picture ? { src: picture.path, alt: rest.alt || picture.alt } : hasContent(rest.text) && !rest.icon && text) }
}

/**
 * What a merchant set of an element, or of an item of its list, as its
 * component takes it: a link as the address it goes to, a picture as one of the
 * store's, an avatar drawn as every picture of a store is, the style as the
 * component's `ui`. Only what was set is there, so the design's own look stands
 * for the rest.
 */
export function settingProps(type: string, part: UiPart, { linkTo, pictureUrl, avatarPicture, slots, avatarText }: UiPropsContext): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(part)) {
    if (value === undefined || NOT_PROPS.has(name) || slots.has(name)) continue
    if (name === 'to') props.to = linkTo(value as string)
    else if (name === 'avatar') Object.assign(props, hasContent(value) && { avatar: avatarProps(value as UiPart, avatarPicture, avatarText?.(part)) })
    else if (isImage(value)) {
      const picture = readyImage(value)
      if (picture && pictureUrl) props[name] = pictureUrl(picture, PICTURE_WIDTH[type] ?? 640)
    }
    else props[name] = value
  }
  if (part.target) props.target = '_blank'
  // Said to search engines; the two others are what a link that leaves the store has anyway.
  if (part.rel) props.rel = 'sponsored noopener noreferrer'
  const ui = styleClasses(part.style)
  if (ui) props.ui = ui
  return props
}

/** On a `UStepper`: Reka UI says the open step in English whatever the page's language, so its line is kept from being read, and `Steps` and `useElementItems` say it in the page's. */
export const ENGLISH_STEP_HIDDEN = '[&>[role=status]]:hidden'
