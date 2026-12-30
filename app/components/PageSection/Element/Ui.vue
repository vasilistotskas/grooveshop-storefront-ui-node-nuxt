<script lang="ts" setup>
import type { VNode } from 'vue'
import { h } from 'vue'

/**
 * Draws any Nuxt UI element of the builder (`shared/builder/nuxt-ui`): what
 * the merchant set as the component's props, over the look its section gives
 * it, and the elements it holds in the component's slots, each by
 * `PageSection/Element` in its turn. No element has a file of its own: what
 * differs between them is data (`UI_BINDINGS`, `uiElementProps`).
 *
 * Its slots are made here and not in the template: a component that counts what
 * it holds (`UAvatarGroup`) needs the elements bare, with no fragment around.
 */
const props = defineProps<{
  type: string
  part: UiPart | undefined
  /** What dresses it where the merchant chose nothing. */
  look?: ElementLook
}>()

const mark = useBuilderMark()
const linkTo = useLinkTo()
const image = useMediaStreamImage()
const draws = useElementDraws()
const onCanvas = useBuilderSurface() === 'canvas'

const Element = resolveComponent('PageSectionElement')
const Elements = resolveComponent('PageSectionElements')
const Logos = resolveComponent('PageSectionElementLogos')
const Moving = resolveComponent('LazyPageSectionElementMoving')
const Copy = resolveComponent('LazyPageSectionElementCopy')
const Opener = resolveComponent('LazyPageSectionElementOpener')
/** An avatar's picture through Media Stream, as every other picture of a page (Nuxt UI's own image component would send it through IPX, which serves the app's `public/` folder only). */
const avatarPicture = { img: resolveComponent('ImgWithFallback') }
const pictureUrl = (picture: ResolvedAsset, width: number) => image(picture.path, { width, format: 'webp' }, { provider: 'mediaStream' })

const { t } = useI18n({ useScope: 'global' })
const binding = computed(() => UI_BINDINGS[props.type]!)
const list = useElementItems(() => props.type, () => props.part, { Elements, EmptyNote: resolveComponent('LazyPageSectionElementEmptyNote'), Badge: resolveComponent('UBadge') })
const data = useElementData(() => props.type, () => props.part, {
  Scroll: resolveComponent('LazyPageSectionElementScroll'), Numbers: resolveComponent('LazyPageSectionElementNumbers'), Icon: resolveComponent('UIcon'), Link: resolveComponent('NuxtLink'), Plan: resolveComponent('LazyPageSectionElementPlan'),
}, () => level.value)

/** What moves by itself stands still once the visitor stops it, for who asked for less motion, and while it is edited. */
const stopped = ref(onCanvas)
const calm = import.meta.client ? useMediaQuery('(prefers-reduced-motion: reduce)') : ref(false)
const moves = computed(() => {
  const { autoplay, autoScroll, marquee } = props.part ?? {}
  return props.type === 'marquee' || (props.type === 'page_logos' && marquee === true) || (slides.value.length > 1 && (autoplay === true || autoScroll === true))
})
/** One object each, since a new one starts the carousel again. A press in it stops it for good, by the button's own switch. */
const PLAYS = { stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true }
const slides = computed(() => props.type === 'carousel' ? (props.part?.elements ?? []).filter(item => onCanvas || draws(item)) : [])
/** A press in a carousel that moves stops it. */
const stop = () => {
  if (moves.value) stopped.value = true
}
/** The arrow keys in a slide are for what stands there (tabs, a table that scrolls); on the carousel itself they move it. */
const keepArrows = (event: KeyboardEvent) => {
  if (!event.key.startsWith('Arrow')) return
  event.stopPropagation()
  stop()
}
const carouselProps = () => {
  const playing = !stopped.value && !calm.value && PLAYS
  return {
    'items': slides.value,
    // One slide has nowhere to go.
    ...(slides.value.length < 2 && { arrows: false, dots: false }),
    'watchDrag': swipesCarousel,
    'autoplay': props.part?.autoplay === true && playing,
    'autoScroll': props.part?.autoScroll === true && playing,
    'aria-label': props.part?.label || t('elements.carousel'),
    'onPointerdown': stop,
    'onKeydown': stop,
  }
}
/** What a moving row holds, given as many times as the row asks for it: the first is for everyone, each other for the eye alone. */
function repeated(nodes: () => VNode[], times: number): Slot {
  let asked = 0
  return () => asked++ % times === 0 ? nodes() : [h(Copy, null, { default: nodes })]
}

/** Its title's level: one under the heading it stands below, and what it holds one under its own. */
const level = useElementHeading(() => binding.value.heading === true && hasContent(props.part?.title))

/** What dresses an element it holds bare: the look of a free section, but a group's members are of one size, the group's. */
function lookOf(type: string): ElementLook | undefined {
  const look = FREE_LOOKS[type]
  switch (props.type) {
    case 'avatar_group': return undefined
    case 'field_group': return look && { ...look, ...(props.part?.size !== undefined && { size: props.part.size as string }) }
    default: return look
  }
}
/** A list's items stand apart, and hold the line between two of them. */
const LIST_ITEM = ['relative py-3 first:pt-0 last:pb-0', ELEMENTS_FIT]

type Slot = (scope?: { item: ElementItem }) => VNode[]
/** What it holds, for `slot`, which takes it; `place` is the part of it these stand in (a card's foot), to be picked on the editor's preview. */
function held(elements: readonly ElementItem[], slot: string, holds: UiBinding['holds'], place?: UiPart): Slot {
  const bare = () => elements.filter(item => onCanvas || draws(item)).map(item => h(Element, { key: item.part.nodeId, ...item, look: lookOf(item.type), noted: true }))
  switch (holds) {
    case 'cells': return bare
    case 'copies': return repeated(bare, (props.part?.repeat as number | undefined) ?? MARQUEE_COPIES)
    case 'list': return () => bare().map(node => h('div', { key: node.key ?? undefined, role: 'listitem', class: LIST_ITEM }, [node]))
    default: return () => [h(Elements, { elements, gap: elementsGap(props.type, slot, props.part?.style), ...mark(place) })]
  }
}

/** The component's slots that hold something: one with nothing in it is not given, so the component leaves its place out. */
function slotsOf(part: UiPart): Record<string, Slot> {
  const { main, slots = {}, holds } = binding.value
  const taken = (elements: readonly ElementItem[] | undefined) => elements?.some(item => onCanvas || draws(item)) ? elements : undefined
  const own = taken(part.elements)
  if (props.type === 'page_logos') {
    const logos = () => [h(Logos, { logos: part.items, logoClass: styleClasses(part.style)?.logo })]
    return { default: part.marquee === true ? repeated(logos, MARQUEE_COPIES) : logos }
  }
  // One slide each, laid out as anything alone in its place.
  if (props.type === 'carousel') return { default: scope => [h(Elements, { key: scope!.item.part.nodeId, elements: [scope!.item], onKeydown: keepArrows })] }
  if (props.type === 'link') return { default: () => [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/label'), class: ['inline-flex max-w-full flex-wrap items-center gap-2 underline underline-offset-4', ELEMENTS_FIT] }, [part.label as string, ...held(own ?? [], 'default', 'cells')()])] }
  return {
    ...(main && own && { [main]: held(own, main, holds) }),
    ...Object.fromEntries(Object.entries(slots).flatMap(([name, slot]) => {
      const place = part[name] as UiPart | undefined
      const elements = taken(place?.elements)
      return elements ? [[slot, held(elements, slot, undefined, place)]] : []
    })),
  }
}

/** Closed by the visitor: Nuxt UI says so and leaves it to the page to take it away. On the editor's preview it stays, to be edited. */
const { close } = useClosedElements()
const onClose = (open: boolean) => {
  if (!open && !onCanvas) close(props.part!)
}

const onPaused = (next: boolean) => {
  stopped.value = next
}

/** On the editor's preview the slide that holds what is being edited comes into view. */
const carousel = shallowRef<CarouselMoves | null>(null)
const setCarousel = (drawn: unknown) => {
  carousel.value = drawn as CarouselMoves | null
}
if (onCanvas) {
  const selected = useBuilderCanvasSelection()
  watch([selected, () => carousel.value?.emblaApi], ([pick, embla]) => {
    const at = pick ? slides.value.findIndex(({ part }) => holdsNode(part, pick.node)) : -1
    if (embla && at >= 0) embla.scrollTo(embla.internalEngine().slideRegistry.findIndex(group => group.includes(at)), true)
  })
}

if (props.type === 'accordion') useFoundBeforeHydration(UI_LOADERS.accordion)

/** On the editor's preview, slots that mark the texts a Nuxt UI component draws itself. */
function textSlots(type: string, part: UiPart, filled: Record<string, Slot>, unsaid: boolean): Record<string, (scope?: { ui?: Record<string, (opts?: object) => string> }) => VNode[]> {
  if (!mark.onCanvas) return {}
  const markSpan = (pointer: SettingsPointer, value: string) => () => [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: pointer }, value)]
  const chosen = styleClasses(part.style)
  const labelSlot = (): Record<string, (scope?: { ui?: Record<string, (opts?: object) => string> }) => VNode[]> => hasContent(part.label)
    ? { default: (scope?: { ui?: Record<string, (opts?: object) => string> }) => [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/label', 'data-slot': 'label', 'class': scope?.ui?.label?.({ class: chosen?.label }) }, part.label as string)] }
    : {}
  switch (type) {
    case 'alert':
    case 'empty':
    case 'page_feature':
      return {
        ...(hasContent(part.title) && { title: markSpan('/title', part.title as string) }),
        ...(hasContent(part.description) && { description: markSpan('/description', part.description as string) }),
      }
    case 'card':
      return filled.header
        ? {}
        : {
            ...(hasContent(part.title) && { title: markSpan('/title', part.title as string) }),
            ...(hasContent(part.description) && { description: markSpan('/description', part.description as string) }),
          }
    case 'page_section':
      return {
        ...(hasContent(part.headline) && { headline: markSpan('/headline', part.headline as string) }),
        ...((hasContent(part.title) || unsaid) && { title: markSpan('/title', (part.title as string | undefined) || t('builder_canvas.unnamed')) }),
        ...(hasContent(part.description) && { description: markSpan('/description', part.description as string) }),
      }
    case 'user':
      return {
        ...(hasContent(part.name) && { name: markSpan('/name', part.name as string) }),
        ...(hasContent(part.description) && { description: markSpan('/description', part.description as string) }),
      }
    case 'badge':
    case 'separator':
      return labelSlot()
    case 'chip':
      return hasContent(part.text) ? { content: markSpan('/text', part.text as string) } : {}
    case 'kbd':
      return hasContent(part.value) ? { default: markSpan('/value', part.value as string) } : {}
    case 'chat_message':
      return hasContent(part.parts) ? { content: () => [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/parts', 'data-slot': 'text' }, part.parts as string)] } : {}
    default:
      return {}
  }
}

const Drawn = () => {
  const { type, part, look } = props
  const component = UI_COMPONENTS[type]
  if (!component || !part || !draws.stands({ type, part })) return undefined
  if (binding.value.opens) return h(Opener, { type, part })
  const slots = new Set([...Object.keys(binding.value.slots ?? {}), ...(binding.value.lists ?? []).map(({ prop }) => prop)])
  const context = { linkTo, pictureUrl, avatarPicture, slots, avatarText: mark.text('/avatar/text') }
  const filled = slotsOf(part)
  const settingsOf = (item: UiPart) => settingProps(type, item, context)
  const items = list.list.value && list.drawn(settingsOf)
  const figures = data(settingsOf)
  // On the editor's preview the side of the words is there to be filled in before it has one.
  const unsaid = type === 'page_section' && onCanvas && ![part.title, part.headline, part.description].some(hasContent)
  // `UPageLogos` has no title slot: on the editor's preview the title stands above it so it carries its mark.
  const logosTitle = type === 'page_logos' && mark.onCanvas && hasContent(part.title)
  // Nuxt UI puts a chip's attributes on what it holds, which has a mark of its own: on the editor's preview the chip gets a box to carry its mark.
  const boxed = type === 'chip' && mark.onCanvas
  const directText = mark.onCanvas && (
    type === 'chat_shimmer'
    || (type === 'avatar' && !readyImage(part.src as ResolvedImage | undefined) && !part.icon && hasContent(part.text))
    || (type === 'color_mode_avatar' && !part.icon && hasContent(part.text))
  )
    ? { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/text' }
    : {}
  const partForProps = unsaid ? { ...part, title: t('builder_canvas.unnamed') } : logosTitle ? { ...part, title: undefined } : part
  const drawn = h(component, {
    ...(!boxed && !logosTitle && mark(part)),
    ...directText,
    ...look,
    ...uiElementProps(type, partForProps, context, { filled: Object.keys(filled), count: figures?.count ?? list.count.value }),
    ...(type === 'carousel' && { ...carouselProps(), ref: setCarousel }),
    ...(type === 'marquee' && { repeat: part.repeat ?? MARQUEE_COPIES }),
    ...items?.props,
    ...figures?.props,
    ...(part.close === true && { 'onUpdate:open': onClose }),
    ...(binding.value.heading && { as: { title: `h${level.value}` } }),
  }, { ...textSlots(type, part, filled, unsaid), ...filled, ...items?.slots, ...figures?.slots })
  if (figures?.around) return figures.around(drawn)
  if (logosTitle) {
    const titleNode = h(`h${level.value}`, { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/title', class: 'mb-10 text-center text-lg font-semibold text-highlighted' }, part.title as string)
    const wrapped = h('div', mark(part), [titleNode, drawn])
    return moves.value ? h(Moving, { 'paused': stopped.value, 'onUpdate:paused': onPaused }, { default: () => [wrapped] }) : wrapped
  }
  // Its two sides stand by the room they have, too.
  if (type === 'page_section') return h('div', { class: '@container w-full' }, [drawn])
  const box = type === 'carousel' ? h('div', { class: '@container w-full' }, [drawn]) : drawn
  if (moves.value) return h(Moving, { 'paused': stopped.value, 'onUpdate:paused': onPaused }, { default: () => [box] })
  if (type === 'carousel') return box
  // What stands across changes with the room it has, not with the screen: a row of steps in a narrow card is a column.
  if (items) return h('div', { class: '@container' }, [drawn, ...(items.status ? [h('p', { role: 'status', class: 'sr-only' }, items.status)] : [])])
  return boxed ? h('span', { ...mark(part), class: 'inline-flex' }, [drawn]) : drawn
}
</script>

<template>
  <Drawn />
</template>
