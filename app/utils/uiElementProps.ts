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
  /** The slots of the component that hold something drawn. */
  filled: readonly string[]
  /** How many items of its list are drawn. */
  count: number
}

/**
 * An element's part as the props of its component: what the merchant set
 * (`settingProps`), and what fits the component to a page of a store. Apart
 * from what a button needs, since every page has buttons and few have elements.
 */
export function uiElementProps(type: string, part: UiPart, context: UiPropsContext, drawn: UiDrawn): Record<string, unknown> {
  const props = settingProps(type, part, context)
  const ui = props.ui as Record<string, string> | undefined
  const base = [COLUMNS[type]?.[part.columns as number], ui?.base, type === 'page_columns' && FLOWING_GAPS[part.style?.base?.gap ?? '']]
  if (COLUMNS[type]) props.ui = { ...ui, base }
  // Where the component itself places what it holds.
  const row = HOLDS_AT[type]
  if (row) props.ui = { ...props.ui as object, [row]: [ELEMENTS_FIT, (props.ui as Record<string, unknown> | undefined)?.[row]] }
  return { ...props, ...ADAPTED[type]?.(props, part, { ...drawn, avatar: picture => avatarProps(picture, context.avatarPicture) }) }
}

/** The picture that speaks for a pair for the light and the dark pages: the light one, else the other. */
const modePicture = ({ light, dark }: UiPart) => readyImage(light as ResolvedImage | undefined) ?? readyImage(dark as ResolvedImage | undefined)

/** Their addresses: one that is missing, or gone from the library, is the other's, so no page is left without a picture. */
const inBothModes = ({ light, dark }: Record<string, unknown>) => ({ light: light ?? dark, dark: dark ?? light })

/** How many slides are in sight, by the room there is: one on a phone. */
const SLIDE_WIDTH: Readonly<Record<number, string>> = { 2: '@md:basis-1/2', 3: '@md:basis-1/2 @3xl:basis-1/3', 4: '@md:basis-1/2 @3xl:basis-1/4' }

/** How many times a moving row draws what it holds, where the merchant chose no number: enough that a wide screen never shows its end. */
export const MARQUEE_COPIES = 4
/**
 * A moving row stands still once its button stopped it (the button's own box says so: a class of the row would miss a
 * press made before the row hydrated, since hydration patches no class) and while something in it has the keyboard,
 * at its start then, so what has the focus is where it can be seen (`Element/Moving`). The class of the movement sets
 * the play state too, so these outrank it.
 */
const STILL = 'group-data-paused/moving:[animation-play-state:paused]! group-focus-within:[animation-play-state:paused]! group-has-focus-visible:animate-none! **:scroll-m-2 motion-reduce:w-full motion-reduce:min-w-0 motion-reduce:flex-wrap motion-reduce:justify-start motion-reduce:not-first:hidden'
/** The space between the things of a moving row, which its movement counts too. */
const MOVING_GAPS: Readonly<Record<string, string>> = { none: '0px', sm: '0.5rem', md: '1rem', lg: '2rem', xl: '3rem' }
const movingGap = (style: ElementStyle | undefined) => {
  const step = style?.content?.gap ?? style?.logos?.gap ?? style?.root?.gap
  return step && { '--gap': MOVING_GAPS[step] }
}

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
  // The visitor is always given a way to move it that needs no dragging, under it and not over a picture.
  carousel: ({ ui, arrows, dots, fade, orientation, startIndex, loop, autoScroll }, { columns, label, style }) => {
    const chosen = styleClasses(style)
    const upright = orientation === 'vertical'
    return {
      'label': undefined,
      'aria-label': label,
      'arrows': arrows !== false || dots !== true,
      // What scrolls on and on has no end to stop at.
      'loop': loop ?? autoScroll,
      'startIndex': ((startIndex as number | undefined) ?? 1) - 1,
      'ui': {
        ...(ui as object),
        root: ['w-full rounded-md outline-primary/25 focus-visible:outline-3', chosen?.root],
        // The frame of a slide is drawn around it: at the edges it needs a little room.
        viewport: ['p-0.5', chosen?.viewport],
        container: [upright && 'h-80 items-stretch', chosen?.container],
        item: [!fade && !upright && SLIDE_WIDTH[columns as number], chosen?.item],
        // The dots come once it has started: their room is kept.
        controls: ['mt-4 flex min-h-3 flex-wrap items-center justify-center gap-4', chosen?.controls],
        arrows: 'flex gap-2',
        prev: ['static translate-none sm:static', chosen?.prev],
        next: ['static translate-none sm:static', chosen?.next],
        dots: ['static w-auto', chosen?.dots],
      },
    }
  },
  // The library fades the texts of its axes until they are too faint to read, and no tool looks into a drawing.
  chart: ({ ui }, { style }) => {
    const chosen = styleClasses(style)
    return { ui: { ...(ui as object), root: ['text-toned', chosen?.root], base: ['max-w-full overflow-hidden [&_text]:[fill-opacity:1]', chosen?.base] } }
  },
  // The edges fade by a mask, which shows on any ground; Nuxt UI paints them in the colour of the page's own. For who asked for less motion it is a plain row, each thing in it once.
  marquee: ({ ui, orientation, overlay, pauseOnHover }, { style }) => {
    const chosen = styleClasses(style)
    const upright = orientation === 'vertical'
    return { overlay: false, style: movingGap(style), ui: {
      ...(ui as object),
      root: ['w-full has-focus-visible:mask-none motion-reduce:h-auto motion-reduce:mask-none', upright && 'h-80', overlay !== false && (upright ? 'mask-y-from-85%' : 'mask-x-from-85%'), chosen?.root],
      content: [STILL, pauseOnHover === true && 'group-hover:[animation-play-state:paused]!', chosen?.content],
    } }
  },
  // Two sides while each has something and room to be read, else one as wide as the place; the words first where one goes under the other. It stands in a section: the space over and under it is the section's.
  page_section: ({ ui, title }, { headline, description, style }, { filled }) => {
    const chosen = styleClasses(style)
    const sides = filled.includes('default') && (filled.includes('body') || [title, headline, description].some(hasContent))
    return { orientation: 'horizontal', ui: {
      ...(ui as object),
      // With one side, what Nuxt UI puts in the other's place gets no gap of its own.
      container: ['grid max-w-none items-center px-0 py-0 sm:px-0 sm:py-0 lg:px-0 lg:py-0', sides ? 'grid-cols-2 gap-8 sm:gap-8 stacked-many:grid-cols-1' : 'gap-0 sm:gap-0 lg:grid-cols-1', chosen?.container],
      wrapper: ['min-w-0 stacked-many:order-first', chosen?.wrapper],
      leading: ['mb-4', chosen?.leading],
      headline: ['wrap-anywhere', chosen?.headline],
      title: ['text-2xl wrap-anywhere sm:text-3xl lg:text-3xl', chosen?.title],
      description: ['whitespace-pre-line text-toned sm:text-base', title ? 'mt-3' : undefined, chosen?.description],
      body: ['mt-6', chosen?.body],
    } }
  },
  page_feature: ({ ui }, { style }) => {
    const chosen = styleClasses(style)
    return { ui: { ...(ui as object), wrapper: ['min-w-0', chosen?.wrapper], title: ['wrap-anywhere', chosen?.title], description: ['whitespace-pre-line text-toned wrap-anywhere', chosen?.description] } }
  },
  // As many beside each other as have room, each as tall as the tallest; one alone is no wider than a plan.
  pricing_plans: ({ ui }, { style, orientation }, { count }) => {
    return { ui: { ...(ui as object), base: ['gap-6', orientation !== 'vertical' && ['grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] lg:grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]', count === 1 && 'max-w-md'], styleClasses(style)?.base] } }
  },
  progress: ({ ui, orientation }, { style }) => {
    const chosen = styleClasses(style)
    return { ui: { ...(ui as object), root: [orientation === 'vertical' && 'h-48 flex-row', chosen?.root] } }
  },
  progress_group: ({ ui, orientation }, { style }) => {
    const chosen = styleClasses(style)
    return { ui: {
      ...(ui as object),
      root: [orientation === 'vertical' && 'h-48', chosen?.root],
      status: ['whitespace-nowrap text-toned', chosen?.status],
      list: ['w-full', chosen?.list],
      item: ['items-start', chosen?.item],
      itemLeadingDot: ['mt-1.5', chosen?.itemLeadingDot],
      itemLabel: ['whitespace-normal wrap-anywhere', chosen?.itemLabel],
      itemTrailing: ['text-toned tabular-nums', chosen?.itemTrailing],
    } }
  },
  // Its own place scrolls (`Element/Scroll`); its texts take more lines before that, and its title is for everyone.
  table: ({ ui }, { style }) => {
    const chosen = styleClasses(style)
    return { ui: {
      ...(ui as object),
      root: ['overflow-visible', chosen?.root],
      caption: ['not-sr-only pb-3 text-start font-medium text-highlighted', chosen?.caption],
      th: ['min-w-20 px-3 align-bottom', chosen?.th],
      td: ['min-w-20 px-3 align-top whitespace-normal text-toned', chosen?.td],
    } }
  },
  tree: ({ ui }, { style }) => {
    const chosen = styleClasses(style)
    return { ui: { ...(ui as object), root: ['w-full', chosen?.root], link: ['text-start', chosen?.link], linkLabel: ['whitespace-normal wrap-anywhere', chosen?.linkLabel] } }
  },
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
  chat_message: ({ ui }, { nodeId, parts, style }, { filled }) => ({
    id: nodeId ?? '',
    role: 'user',
    parts: [{ type: 'text', text: parts }],
    ...(!filled.includes('actions') && { ui: { ...(ui as object), container: ['pb-0', styleClasses(style)?.container] } }),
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
  page_logos: ({ ui, marquee }, { style }) => {
    const chosen = styleClasses(style)
    return marquee === true
      ? { marquee: { repeat: MARQUEE_COPIES, overlay: false, style: movingGap(style), ui: { root: 'mask-x-from-85% has-focus-visible:mask-none motion-reduce:mask-none', content: STILL } }, ui: { ...(ui as object), logos: [chosen?.logos] } }
      : { ui: { ...(ui as object), logos: ['flex-wrap gap-y-8', chosen?.logos] } }
  },
}
