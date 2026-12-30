<script lang="ts" setup>
import type { VNode } from 'vue'
import { h } from 'vue'

/**
 * A window a merchant fills, over the page: `UModal` or `USlideover`, by the
 * type of its element, with its title, what it holds and its foot. Asked for
 * by the button that opens it (`Action/OpenWindow`), and on the editor's
 * preview by its place on the page, open for as long as something in it is
 * picked (`Element/Opener`). There it leaves the page behind it to be pressed
 * and takes no focus from the form, and its closing button picks the button
 * that opens it, so the window closes.
 */
const props = defineProps<{
  type: string
  part: UiPart
  /** What gets the focus back when it closes. */
  opener?: HTMLElement
}>()

const open = defineModel<boolean>('open', { default: true })

const mark = useBuilderMark()
const linkTo = useLinkTo()
const { t } = useI18n({ useScope: 'global' })
const onCanvas = useBuilderSurface() === 'canvas'
const Elements = resolveComponent('PageSectionElements')
const Scroll = resolveComponent('PageSectionElementScroll')

// Its title is the heading of all it holds, whatever stands around its button.
provideElementHeading(() => 3)
// What a visitor closes in it is closed here alone, or the window would go with it.
const { draws } = usePageWindows(provideClosedElements())

const NO_PICTURE = { img: resolveComponent('ImgWithFallback') }
const binding = computed(() => UI_BINDINGS[props.type]!)

/** Its own elements stand between its title and its foot, and scroll where they have no room. */
const inPlace = (slot: string, held: VNode) => slot === binding.value.main
  ? h(Scroll, { label: props.part.title as string, upright: true, class: ['p-4 sm:p-6', styleClasses(props.part.style)?.body] }, { default: () => [held] })
  : held

/** Its slots that hold something. */
const slots = computed(() => ({
  ...(mark.onCanvas && {
    title: () => [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/title') }, (props.part.title as string | undefined) || t('builder_canvas.unnamed'))],
    ...(hasContent(props.part.description) && { description: () => [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/description') }, props.part.description as string)] }),
  }),
  ...Object.fromEntries([
    [binding.value.main!, props.part] as const,
    ...Object.entries(binding.value.slots ?? {}).map(([name, slot]) => [slot, props.part[name] as UiPart | undefined] as const),
  ].flatMap(([slot, place]) => place?.elements?.some(item => onCanvas || draws(item))
    ? [[slot, () => [inPlace(slot, h(Elements, { elements: place.elements, gap: elementsGap(props.type, slot, props.part.style), ...(place !== props.part && mark(place)) }))]]]
    : [])),
}))

const settings = computed(() => windowProps(settingProps(props.type, props.part, { linkTo, avatarPicture: NO_PICTURE, slots: new Set(['trigger', ...Object.keys(binding.value.slots ?? {})]) }), props.part.style))

const keepFocus = (event: Event) => {
  event.preventDefault()
}
const { follow, giveBack } = useLinksWithinPage(() => {
  open.value = false
})

const drawn = computed(() => onCanvas
  ? {
      ...settings.value,
      title: props.part.title || t('builder_canvas.unnamed'),
      open: true,
      modal: false,
      transition: false,
      content: { ...mark(props.part), onOpenAutoFocus: keepFocus, onCloseAutoFocus: keepFocus },
      close: { ...mark({ nodeId: staticChildId(props.part.nodeId!, 'trigger') }), [BUILDER_CANVAS_CLOSE_ATTRIBUTE]: '' },
    }
  : { ...settings.value, 'open': open.value, 'content': { onCloseAutoFocus: (event: Event) => giveBack(event, props.opener), onClick: follow }, 'onUpdate:open': (next: boolean) => {
      open.value = next
    } })

const Drawn = () => h(UI_COMPONENTS[props.type]!, drawn.value, slots.value)
</script>

<template>
  <Drawn />
</template>
