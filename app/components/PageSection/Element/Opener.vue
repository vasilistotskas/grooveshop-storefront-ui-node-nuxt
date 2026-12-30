<script lang="ts" setup>
import type { VNode } from 'vue'
import { h } from 'vue'

/**
 * An element that opens at a press of its own button (its part `trigger`):
 * over the page (`UiBinding.opens` is `window`: the button's action does it,
 * as any other button's can), or where it stands (a box beside the button, a
 * menu, more under it).
 *
 * What a window, a box and a menu hold is in the page only once they open. A
 * search engine or the browser's own search could not open them, and the page
 * would pay for the pictures in them. What a `collapsible` hides is in the
 * page, where both can read it and the browser can open it.
 *
 * On the editor's preview it is open for as long as it, or something in it, is
 * picked; a press on its button picks it. While the button itself is picked, it
 * is closed.
 */
const props = defineProps<{ type: string, part: UiPart }>()

const { t } = useStoreI18n('components/PageSection/Element/Opener')
const { $i18n: { t: shared } } = useNuxtApp()
const mark = useBuilderMark()
const read = useButtonElement()
const linkTo = useLinkTo()
const { draws, isOpened } = usePageWindows()
const { icons } = useAppConfig().ui
const route = useRoute()
const onCanvas = useBuilderSurface() === 'canvas'

const Button = resolveComponent('PageSectionButton')
const Elements = resolveComponent('PageSectionElements')
const Panel = resolveComponent('LazyPageSectionWindow')
const Scroll = resolveComponent('PageSectionElementScroll')
const EmptyNote = resolveComponent('LazyPageSectionElementEmptyNote')
const avatarPicture = { img: resolveComponent('ImgWithFallback') }

const binding = computed(() => UI_BINDINGS[props.type]!)
const over = computed(() => binding.value.opens === 'window')
const trigger = computed(() => props.part.trigger as ButtonElementProps | undefined)

const picked = onCanvas ? useBuilderCanvasSelection() : undefined
const triggerPicked = computed(() => picked?.value?.node === staticChildId(props.part.nodeId!, 'trigger'))
const filled = computed(() => {
  const node = picked?.value?.node
  return node !== undefined && !triggerPicked.value && holdsNode(props.part, node)
})

const opened = ref(props.part.defaultOpen === true)
const open = computed(() => filled.value || opened.value)
watch(() => props.part.defaultOpen, (first) => {
  opened.value = first === true
})
// A link in a box beside its button may lead to another place of the same page.
if (props.type !== 'collapsible') {
  watch(() => route.fullPath, () => {
    opened.value = false
  })
}
else useFoundBeforeHydration(UI_LOADERS[props.type])

/** Over the page it is a step of the section, as its other buttons are; what opens where it stands is quieter. */
const LOOKS = { window: FREE_LOOKS.button, place: { color: 'neutral', variant: 'outline', size: 'lg' } } as const satisfies Record<string, ButtonElementLook>
/** On the editor's preview it opens by being picked, so a press on it picks what it opens, which has the mark while it is open, and it says so while a visitor sees nothing of it yet. */
function calledOnPreview(own: ButtonElementProps): ButtonElement | undefined {
  const name = own.label || props.part.title as string | undefined || shared('builder_canvas.unnamed')
  const label = draws({ type: props.type, part: props.part }) ? name : `${name}: ${t('unfinished')}`
  const drawn = read({ ...own, label }, LOOKS[binding.value.opens!], { opens: true })
  return drawn && { ...drawn, mark: filled.value || triggerPicked.value ? {} : mark(props.part) }
}
const button = computed(() => {
  const own = trigger.value && { ...trigger.value, to: undefined, action: undefined }
  if (onCanvas) return own && calledOnPreview(own)
  return over.value
    ? read(own && { ...own, action: { kind: 'openWindow', window: props.part.nodeId } }, LOOKS.window)
    : read(own, LOOKS.place, { opens: true })
})

/** Which way it opens, by the arrow at the button's end. */
const ARROW = {
  dropdown_menu: { trailingIcon: icons.chevronDown },
  collapsible: { trailingIcon: icons.chevronDown, class: 'group', ui: { trailingIcon: 'transition-transform group-data-[state=open]:rotate-180' } },
} as const
function drawnButton(): VNode[] {
  const drawn = h(Button, { button: button.value, ...ARROW[props.type as keyof typeof ARROW] })
  return [onCanvas ? h('span', { ...mark(trigger.value), class: 'inline-flex max-w-full' }, [drawn]) : drawn]
}

const keepFocus = (event: Event) => {
  event.preventDefault()
}
/** The box itself takes the focus, so a screen reader reads it from its start; Tab goes on to what is in it. */
const focusBox = (event: Event) => {
  event.preventDefault()
  ;(event.target as HTMLElement).querySelector<HTMLElement>('[data-held]')?.focus({ preventScroll: true })
}
const { follow, giveBack } = useLinksWithinPage(() => {
  opened.value = false
})
/** A box and a menu are named by their button. */
const toButton = (event: Event) => {
  const box = event.target as Element
  const name = (box.closest('[aria-labelledby]') ?? box.querySelector('[aria-labelledby]'))?.getAttribute('aria-labelledby')
  giveBack(event, name ? document.getElementById(name) : undefined)
}
const FOCUS = onCanvas ? { onOpenAutoFocus: keepFocus, onCloseAutoFocus: keepFocus } : { onCloseAutoFocus: toButton }

const held = () => h(Elements, { elements: props.part.elements, gap: elementsGap(props.type, 'content', props.part.style) })

/** A menu's links, and on the editor's preview the ones with something missing. */
const links = computed(() => {
  const list = binding.value.lists?.[0]
  if (!list) return []
  return (props.part[list.prop] as UiPart[] | undefined ?? []).filter(item => onCanvas || draws.item(list, item)).map((item) => {
    const propsOfItem = settingProps(props.type, item, { linkTo, avatarPicture, slots: new Set(), avatarText: mark.text('/avatar/text') })
    return {
      ...propsOfItem,
      ...(mark.onCanvas && propsOfItem.avatar ? { avatar: { ...propsOfItem.avatar as object, ...mark(item) } } : {}),
      source: item,
      label: hasContent(item.label) ? item.label as string : shared('builder_canvas.unnamed'),
    }
  })
})

/** What the browser's own search found is in it: it opens, and so does each place around it, whichever of them the browser asked (`useElementItems`). */
const openFound = (event: Event) => {
  opened.value = true
  if ((event.target as Element).parentElement === event.currentTarget) event.stopPropagation()
}

function placed(): VNode {
  const { side, align, arrow, size } = props.part
  const component = UI_COMPONENTS[props.type]!
  const state = { open: open.value, ui: PLACED[props.type]!(props.part.style), ...(!onCanvas && { 'onUpdate:open': (next: boolean) => {
    opened.value = next
  } }) }
  const place = { arrow: arrow === true, content: { ...(side !== undefined && { side }), ...(align !== undefined && { align }), ...FOCUS } }
  switch (props.type) {
    case 'dropdown_menu':
      return h(component, { ...state, ...place, size, items: links.value, modal: false }, {
        default: drawnButton,
        ...(onCanvas && {
          'content-top': () => h('span', { ...mark(props.part), class: 'pointer-events-none absolute inset-0' }),
          'item-label': ({ item }: { item: { source: UiPart, label: string } }) => h('span', { ...mark(item.source), [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/label') }, item.label),
          'item-description': ({ item }: { item: { source: UiPart, description?: string } }) => item.description ? h('span', { ...mark(item.source), [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/description') }, item.description) : undefined,
        }),
      })
    case 'popover':
      return h(component, { ...state, ...place, content: { onOpenAutoFocus: focusBox, ...place.content } }, {
        default: drawnButton,
        content: () => [h('div', { 'data-held': '', 'tabindex': -1, 'class': 'outline-none', 'onClick': follow, ...mark(props.part) }, [
          // The room for the ring of what has the focus at its edges.
          h(Scroll, { label: trigger.value?.label as string, upright: true, class: '-m-1 max-h-[calc(var(--reka-popover-content-available-height)-1.5rem)] w-auto max-w-none p-1' }, { default: () => [held()] }),
        ])],
      })
    default:
      return h(component, { ...state, ...mark(props.part), unmountOnHide: false, onBeforematchCapture: openFound }, { default: drawnButton, content: () => [h('div', { class: 'pt-4' }, [held()])] })
  }
}

const note = computed(() => t(isOpened(props.part.nodeId!) ? 'opened_elsewhere' : 'unopened', { name: props.part.title as string || shared('builder_canvas.unnamed') }))
const Drawn = () => over.value
  ? [
      ...(button.value ? drawnButton() : [h(EmptyNote, filled.value ? {} : mark(props.part), { default: () => note.value })]),
      ...(filled.value ? [h(Panel, { type: props.type, part: props.part })] : []),
    ]
  : placed()
</script>

<template>
  <Drawn />
</template>

<i18n lang="yaml">
el:
  unfinished: δεν φαίνεται ακόμη στη σελίδα, συμπληρώστε το
  opened_elsewhere: 'Παράθυρο «{name}»: το ανοίγει άλλο κουμπί της σελίδας'
  unopened: 'Παράθυρο «{name}»: κανένα κουμπί δεν το ανοίγει'
en:
  unfinished: not on the page yet, fill it in
  opened_elsewhere: 'Window "{name}": another button of the page opens it'
  unopened: 'Window "{name}": no button opens it'
</i18n>
