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

/** The same steps between things that stand one under the other in a column of a page that flows, where a gap reaches only the columns. */
const FLOWING_GAPS: Readonly<Record<string, string>> = { none: 'space-y-0', sm: 'space-y-2', md: 'space-y-4', lg: 'space-y-8', xl: 'space-y-12' }

/** What is drawn of an element, for the components that change with it. */
interface UiDrawn {
  /** Whether anything it holds in its own place is drawn. */
  holds: boolean
  /** How many items of its list are drawn. */
  count: number
}

/**
 * An element's part as the props of its component: what the merchant set
 * (`settingProps`), and what fits the component to a page of a store. Apart
 * from what a button needs, since every page has buttons and few have elements.
 */
export function uiElementProps(type: string, part: UiPart, context: UiPropsContext, { holds, count }: UiDrawn): Record<string, unknown> {
  const props = settingProps(type, part, context)
  const ui = props.ui as Record<string, string> | undefined
  const base = [COLUMNS[type]?.[part.columns as number], ui?.base, type === 'page_columns' && FLOWING_GAPS[part.style?.base?.gap ?? '']]
  if (COLUMNS[type]) props.ui = { ...ui, base }
  // Where the component itself places what it holds.
  const row = HOLDS_AT[type]
  if (row) props.ui = { ...props.ui as object, [row]: [ELEMENTS_FIT, (props.ui as Record<string, unknown> | undefined)?.[row]] }
  return { ...props, ...ADAPTED[type]?.(props, part, { avatar: picture => avatarProps(picture, context.avatarPicture), holds, count }) }
}

/** The picture that speaks for a pair for the light and the dark pages: the light one, else the other. */
const modePicture = ({ light, dark }: UiPart) => readyImage(light as ResolvedImage | undefined) ?? readyImage(dark as ResolvedImage | undefined)

/** Their addresses: one that is missing, or gone from the library, is the other's, so no page is left without a picture. */
const inBothModes = ({ light, dark }: Record<string, unknown>) => ({ light: light ?? dark, dark: dark ?? light })

/** More items than this have no room side by side on any screen, so they stand one under the other. */
const MOST_ACROSS = 8

/** How large the circle of a step is, by the size of the steps: the line to the next one starts under it. */
const STEP_CIRCLE: Readonly<Record<string, string>> = { xs: '1.5rem', sm: '2rem', md: '2.5rem', lg: '3rem', xl: '3.5rem' }

/** What a chosen colour fills, and the words that read on it (`app.config.ts` pairs a solid button and badge the same way). */
const ON_TINT: Readonly<Record<string, string>> = { primary: '--ui-on-primary', secondary: '--ui-on-secondary', success: '--ui-on-success', warning: '--ui-on-warning' }
const tintOf = (color: unknown = 'primary') => ({
  '--tint': color === 'neutral' ? 'var(--ui-bg-inverted)' : `var(--ui-${color as string})`,
  '--on-tint': `var(${ON_TINT[color as string] ?? '--ui-text-inverted'})`,
})

/**
 * How things across (steps, a timeline) go one under the other where their
 * place is narrow: up to four fit side by side in half a desk's width, more
 * need most of it. Two sets of classes and no mark on the box, since a box may
 * stand in another of the other kind.
 */
const FEW_ACROSS = 4
const STACKED = {
  few: {
    column: 'stacked:flex-col',
    row: 'stacked:flex-row',
    header: 'stacked:flex-col stacked:gap-4',
    step: 'stacked:flex stacked:gap-3 stacked:text-start',
    stepLine: 'stacked:start-[calc(50%-1px)] stacked:end-auto stacked:top-[calc(var(--circle)+6px)] stacked:-bottom-2.5 stacked:h-auto stacked:w-0.5',
    stepWords: 'stacked:px-0',
    line: 'stacked:h-auto stacked:w-0.5',
    words: 'stacked:mt-1.5 stacked:pe-0 stacked:pb-6',
  },
  many: {
    column: 'stacked-many:flex-col',
    row: 'stacked-many:flex-row',
    header: 'stacked-many:flex-col stacked-many:gap-4',
    step: 'stacked-many:flex stacked-many:gap-3 stacked-many:text-start',
    stepLine: 'stacked-many:start-[calc(50%-1px)] stacked-many:end-auto stacked-many:top-[calc(var(--circle)+6px)] stacked-many:-bottom-2.5 stacked-many:h-auto stacked-many:w-0.5',
    stepWords: 'stacked-many:px-0',
    line: 'stacked-many:h-auto stacked-many:w-0.5',
    words: 'stacked-many:mt-1.5 stacked-many:pe-0 stacked-many:pb-6',
  },
} as const
const stackedOf = (count: number) => STACKED[count > FEW_ACROSS ? 'many' : 'few']

/** A ring around the circle of the one it is at, so it is told by more than its colour, which the ones before it have too. */
const CURRENT = 'group-data-[state=active]:shadow-[0_0_0_2px_var(--ui-bg),0_0_0_4px_var(--tint)]'

/** The few components that take what a merchant sets in a shape of their own. */
const ADAPTED: Readonly<Record<string, (props: Record<string, unknown>, part: UiPart, drawn: UiDrawn & { avatar: (picture: UiPart) => Record<string, unknown> }) => Record<string, unknown>>> = {
  // The space between its titles, which stand in no row of their own; a title breaks where its place ends.
  accordion: ({ ui }, { style }) => {
    const chosen = styleClasses(style)
    return { ui: { ...(ui as object), root: [style?.root?.gap && 'flex flex-col', chosen?.root], label: ['min-w-0 wrap-anywhere', chosen?.label] } }
  },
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
  // Every tab is in sight, in as many rows as they need, with its whole name. Nuxt UI's mark of the open one slides along a single row, so here the open one carries its own.
  tabs: ({ ui, color, variant, orientation }, { style }) => {
    const chosen = styleClasses(style)
    const upright = orientation === 'vertical'
    return { style: tintOf(color), ui: {
      ...(ui as object),
      root: ['relative items-start gap-4', upright && 'stacked:flex-col', chosen?.root],
      list: [upright ? 'max-w-2/5 shrink-0 stacked:w-full stacked:max-w-full' : 'max-w-full flex-wrap', chosen?.list],
      indicator: 'hidden',
      // Its small label goes under the name where there is no room beside it, and takes more lines before it leaves the tab.
      trigger: ['max-w-full flex-wrap', variant !== 'link'
        ? 'data-[state=active]:bg-(--tint) data-[state=active]:text-(--on-tint)'
        : ['rounded-none data-[state=active]:text-highlighted', upright ? 'data-[state=active]:shadow-[inset_2px_0_0_var(--tint)]' : 'data-[state=active]:shadow-[inset_0_-2px_0_var(--tint)]'], chosen?.trigger],
      // Of a colour a merchant chose for the names, the open one keeps the one that reads on its ground.
      label: ['overflow-visible text-center whitespace-normal', chosen?.label, 'in-data-[state=active]:text-inherit'],
      trailingBadge: ['h-auto max-w-full shrink *:overflow-visible *:whitespace-normal *:wrap-anywhere', chosen?.trailingBadge],
      // A closed one the browser's search can open (`useElementItems`) keeps a box, which takes no room here.
      content: ['min-w-0 [&[hidden]]:absolute', chosen?.content],
    } }
  },
  stepper: ({ ui, color, size, orientation }, { style, linear }, { count }) => {
    const chosen = styleClasses(style)
    const across = orientation !== 'vertical' && count <= MOST_ACROSS
    const stacked = across ? stackedOf(count) : undefined
    return {
      // A page asks for no order of reading, as a form does: only where the merchant wants one.
      linear: linear === true,
      orientation: across ? 'horizontal' : 'vertical',
      style: { ...tintOf(color), '--circle': STEP_CIRCLE[size as string ?? 'md'] },
      ui: {
        ...(ui as object),
        root: ['w-full', ENGLISH_STEP_HIDDEN, !across && 'stacked:flex-col', chosen?.root],
        header: [stacked?.header ?? 'min-w-0 flex-1', chosen?.header],
        // The whole of a step presses its button (`useElementItems`), where it has one to press.
        item: ['not-data-disabled:cursor-pointer', stacked?.step, chosen?.item],
        container: ['shrink-0', chosen?.container],
        trigger: ['cursor-[inherit] text-toned group-data-[state=active]:text-(--on-tint) group-data-[state=completed]:text-(--on-tint)', CURRENT, chosen?.trigger],
        separator: [stacked?.stepLine, chosen?.separator],
        wrapper: ['min-w-0', across && 'px-1', stacked?.stepWords, chosen?.wrapper],
        description: ['whitespace-pre-line', chosen?.description],
        content: ['min-w-0', !across && 'flex-1', chosen?.content],
      },
    }
  },
  timeline: ({ ui, color, orientation }, { style }, { count }) => {
    const chosen = styleClasses(style)
    const across = orientation === 'horizontal' && count <= MOST_ACROSS
    const stacked = across ? stackedOf(count) : undefined
    return { orientation: across ? 'horizontal' : 'vertical', style: tintOf(color), ui: {
      ...(ui as object),
      root: ['w-full', stacked?.column, chosen?.root],
      item: ['min-w-0', stacked?.row, chosen?.item],
      container: [stacked?.column, chosen?.container],
      indicator: ['text-toned group-data-[state=active]:text-(--on-tint) group-data-[state=completed]:text-(--on-tint)', CURRENT, chosen?.indicator],
      separator: [stacked?.line, chosen?.separator],
      wrapper: ['min-w-0', stacked?.words, chosen?.wrapper],
      // Nuxt UI's own grey for it is under 3:1.
      date: ['text-muted', chosen?.date],
    } }
  },
  // Its logos are drawn by `Element/Logos`; on a phone they take as many rows as they need.
  page_logos: ({ ui }, { style }) => ({ ui: { ...(ui as object), logos: ['flex-wrap gap-y-8', styleClasses(style)?.logos] } }),
}
