import type { ConcreteComponent, VNode } from 'vue'
import { h } from 'vue'

/** An item as its component takes it, and as the merchant left it. */
type DrawnItem = Record<string, unknown> & { value: string, source: UiPart }

/** What an element drawn from a list of items gets of them: props and slots of its component. */
interface DrawnItems {
  props: Record<string, unknown>
  slots: Record<string, (scope: { item?: DrawnItem }) => VNode[]>
  /** What a screen reader is told when another step opens. */
  status?: string
}

/** The setting that names an item, by its element. */
const NAMED_BY: Readonly<Record<string, string>> = { accordion: 'label', stepper: 'title', tabs: 'label', timeline: 'title' }

/** What holds the panels of the elements that show one at a time: a panel of tabs is the component's, one of a step this module's own. */
const PANELS: Readonly<Record<string, string>> = { stepper: '[data-held]', tabs: '[role="tabpanel"]' }
/** What closes: those panels, and each title of an accordion with what is under it. */
const PLACES: Readonly<Record<string, string>> = { ...PANELS, accordion: '[data-slot="item"]' }
/** Which of the places of an element, given by the event's own, holds what was found: of its own places, not of one inside it. */
const placeOf = ({ target, currentTarget }: Event, places: string): number => {
  const root = currentTarget as Element
  return [...root.querySelectorAll(places)].filter(place => place.closest('[data-slot="root"]') === root).findIndex(place => place.contains(target as Element))
}
/**
 * Lets the browser's own search find what a closed panel holds, and open it
 * (`beforematch`), where the browser can; Reka UI does so for an accordion
 * alone. Such a panel still has a box, so the keyboard must be told to pass it.
 */
function findable({ el }: VNode): void {
  const held = el as HTMLElement
  const tab = held.closest<HTMLElement>('[role="tabpanel"]')
  const panel = tab?.contains(held) && held.parentElement === tab ? tab : held
  if (panel.hidden) panel.setAttribute('hidden', 'until-found')
  if (panel !== tab) return
  if (panel.hidden) panel.removeAttribute('tabindex')
  else panel.setAttribute('tabindex', '0')
}

/**
 * The items of an element that opens one of them (tabs, an accordion, steps)
 * or shows them along a line (a timeline): what each is called, what it holds,
 * and which is open. One with nothing to show is left out; on the editor's
 * preview it is a note in its place, and the one that holds what is being
 * edited is open. What is closed stays in the page, hidden.
 */
export function useElementItems(type: () => string, part: () => UiPart | undefined, { Elements, EmptyNote, Badge }: Record<'Elements' | 'EmptyNote' | 'Badge', string | ConcreteComponent>) {
  const { t } = useI18n({ useScope: 'global' })
  const mark = useBuilderMark()
  const draws = useElementDraws()
  const onCanvas = useBuilderSurface() === 'canvas'

  const list = computed(() => NAMED_BY[type()] === undefined ? undefined : UI_BINDINGS[type()]!.lists![0]!)
  const all = computed(() => list.value ? part()?.[list.value.prop] as UiPart[] | undefined ?? [] : [])
  const shown = computed(() => all.value.filter(item => onCanvas || draws.item(list.value!, item)))

  /** The one open before the visitor opens another: the one the merchant chose, else, where one is always open, the first that opens. */
  const first = computed(() => {
    const named = all.value[(part()?.defaultValue as number | undefined ?? 0) - 1]
    if (named && shown.value.includes(named)) return named
    return ['tabs', 'stepper'].includes(type()) ? shown.value.find(({ disabled }) => !disabled) ?? shown.value[0] : undefined
  })
  /** What the visitor opened, once they have. */
  const chosen = shallowRef<string[]>()
  const open = computed(() => {
    const kept = chosen.value?.filter(id => shown.value.some(({ nodeId }) => nodeId === id))
    // Of tabs and steps one is open, whatever became of the last one; an accordion may be closed whole.
    return kept?.length || (kept && type() === 'accordion') ? kept : first.value ? [first.value.nodeId!] : []
  })

  if (onCanvas) {
    const selected = useBuilderCanvasSelection()
    watch([selected, shown], ([pick]) => {
      const holder = pick ? shown.value.find(item => holdsNode(item, pick.node)) : undefined
      if (holder) chosen.value = part()?.type === 'multiple' ? [...new Set([...open.value, holder.nodeId!])] : [holder.nodeId!]
    }, { immediate: true })
  }

  /** What an item holds: its text, then its elements. Nothing for one that holds neither, but on the editor's preview a note for one that needs it. */
  function held(item: UiPart): VNode[] {
    const { main, needs } = list.value!
    const text = item[main === 'description' ? main : 'content'] as string | undefined
    const elements = (item.elements ?? []).filter(element => onCanvas || draws(element))
    const inside = [
      ...(hasContent(text) ? [h('p', { class: 'whitespace-pre-line', [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text(main === 'description' ? '/description' : '/content') }, text)] : []),
      ...(elements.length > 0 ? [h('div', { class: 'text-base text-default' }, [h(Elements, { elements, gap: elementsGap(type(), main!, part()?.style) })])] : []),
    ]
    return inside.length === 0 && onCanvas && needs.includes('content') ? [h(EmptyNote)] : inside
  }

  /** How the component takes them (`setting` of an item as props), and how it draws what each holds. */
  function drawn(settingsOf: (item: UiPart) => Record<string, unknown>): DrawnItems {
    const own = type()
    const { main } = list.value!
    const name = NAMED_BY[own]!
    const inside = new Map(shown.value.map(item => [item, held(item)]))
    const any = [...inside.values()].some(nodes => nodes.length > 0)
    const slot = (part?: string) => part ? `held-${part}` : 'held'
    /** The moment a timeline is at says so to a screen reader too, by its title, or by its date without one. */
    const current = own === 'timeline' ? shown.value.find(({ nodeId }) => nodeId === open.value[0]) : undefined
    const saidBy = current && (hasContent(current[name]) ? name : hasContent(current.date) ? 'date' : undefined)
    const items = shown.value.map((item): DrawnItem => {
      const { content: _, ...settings } = settingsOf(item)
      const nodes = inside.get(item)!
      return {
        ...settings,
        ...(own === 'tabs' && mark.onCanvas && settings.avatar ? { avatar: { ...settings.avatar as object, ...mark(item) } } : {}),
        // The text of a timeline's moment is drawn with its elements.
        ...(main === 'description' && nodes.length > 0 && { description: undefined }),
        ...(!hasContent(item[name]) && !draws.item(list.value!, item) && { [name]: t('builder_canvas.unnamed') }),
        // The component asks for a slot of this name, for the items that have something in it.
        ...((nodes.length > 0 || onCanvas || own === 'stepper' || item === current) && { slot: slot() }),
        value: item.nodeId!,
        source: item,
      }
    })
    /** On the editor's preview the name of a tab or a step takes the press for all of it. */
    const nameOf = (item: DrawnItem) => onCanvas ? h('span', { class: 'after:absolute after:inset-0', ...mark(item.source), [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text(`/${name}` as SettingsPointer) }, item[name] as string) : h('span', item[name] as string)
    const place = (item: UiPart, hidden = false) => h('div', {
      key: item.nodeId,
      hidden: hidden || undefined,
      class: hidden ? undefined : 'flex w-full flex-col gap-4',
      ...mark(item),
      ...(PANELS[own] && { 'data-held': own === 'stepper' ? '' : undefined, 'onVnodeMounted': findable, 'onVnodeUpdated': findable }),
    }, held(item))
    const at = open.value[0]
    const step = items.findIndex(({ value }) => value === at)

    return {
      props: {
        items,
        defaultValue: undefined,
        modelValue: own === 'accordion' && part()?.type === 'multiple' ? open.value : at ?? '',
        ...(own !== 'timeline' && { 'onUpdate:modelValue': (value: unknown) => {
          chosen.value = [value].flat().filter(id => typeof id === 'string')
        } }),
        ...(['accordion', 'tabs'].includes(own) && { unmountOnHide: false }),
        // Steps that hold nothing have nothing to open: their circles are no buttons.
        ...(own === 'stepper' && !any && { disabled: true }),
        ...(['accordion', 'timeline'].includes(own) && mark.items(shown.value)),
        // What the browser found is in one of these: it opens, and so does each place around it, whichever of them the browser asked (a link to a text asks the innermost alone). The one asked is this element's own: then nothing further is told, or an accordion would turn once more.
        ...(PLACES[own] && { onBeforematchCapture: (event: Event) => {
          const id = shown.value[placeOf(event, PLACES[own]!)]?.nodeId
          if (id && !open.value.includes(id)) chosen.value = own === 'accordion' && part()?.type === 'multiple' ? [...open.value, id] : [id]
          if ((event.target as Element).parentElement?.closest('[data-slot="root"]') === event.currentTarget) event.stopPropagation()
        } }),
        // The circle of a step is its button, and small: a press on its words is one on it.
        ...(own === 'stepper' && any && { onClick: (event: MouseEvent) => {
          const step = (event.target as Element).closest('[data-slot="item"]')
          const button = step?.querySelector<HTMLButtonElement>('[data-slot="trigger"]')
          if (!step || !button || button.disabled || button.contains(event.target as Element) || step.closest('[data-slot="root"]') !== event.currentTarget) return
          button.focus()
          chosen.value = [shown.value[[...step.parentElement!.children].indexOf(step)]!.nodeId!]
        } }),
        // Steps that stand in a column for want of room are still across to the library, which then takes Left and Right alone.
        ...(own === 'stepper' && { onKeydown: ({ key, target, currentTarget }: KeyboardEvent) => {
          const by = { ArrowUp: -1, ArrowDown: 1 }[key]
          const button = (target as Element).closest<HTMLElement>('[data-slot="trigger"][data-orientation="horizontal"]')
          const header = button?.closest('[data-slot="header"]')
          if (!by || !button || header?.parentElement !== currentTarget || getComputedStyle(header!).flexDirection !== 'column') return
          const buttons = [...header!.querySelectorAll<HTMLElement>('[data-slot="trigger"]:enabled')]
          buttons[buttons.indexOf(button) + by]?.focus()
        } }),
      },
      slots: {
        ...(any && { [slot(main === 'content' ? undefined : main)]: ({ item }) =>
          // The steps are drawn all, so what the closed ones hold is in the page too.
          own === 'stepper' ? shown.value.map(step => place(step, step.nodeId !== at)) : item ? [place(item.source)] : [] }),
        ...(own === 'accordion' && mark.onCanvas && { default: ({ item }) => [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/label' }, item!.label as string)] }),
        ...(own === 'timeline' && mark.onCanvas && {
          [slot('title')]: ({ item }) => item!.title ? [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/title', ...(item!.source === current && saidBy === 'title' && { 'aria-current': 'true' }) }, item!.title as string)] : [],
          [slot('date')]: ({ item }) => item!.date ? [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/date', ...(item!.source === current && saidBy === 'date' && { 'aria-current': 'true' }) }, item!.date as string)] : [],
          ...(!any && { [slot('description')]: ({ item }) => item!.description ? [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/description' }, item!.description as string)] : [] }),
        }),
        ...(saidBy && !mark.onCanvas && { [slot(saidBy)]: ({ item }) => [item!.source === current ? h('span', { 'aria-current': 'true' }, item![saidBy] as string) : item![saidBy] as VNode] }),
        ...(own === 'tabs' && mark.onCanvas && {
          default: ({ item }) => [nameOf(item!)],
          trailing: ({ item }) => item!.badge || item!.badge === 0
            ? [h(Badge, { color: 'neutral', variant: 'outline', ...mark(item!.source) }, { default: () => h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/badge' }, String(item!.badge)) })]
            : [],
        }),
        // The number in the circle of a step is part of what its button is called.
        ...(own === 'stepper' && {
          [slot(name)]: ({ item }) => [...(item!.icon ? [] : [h('span', { class: 'sr-only' }, `${items.indexOf(item!) + 1}. `)]), nameOf(item!)],
          ...(mark.onCanvas && { [slot('description')]: ({ item }) => item!.description ? [h('span', { ...mark(item!.source), [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/description' }, item!.description as string)] : [] }),
        }),
      },
      ...(own === 'stepper' && any && step >= 0 && { status: t('elements.step', { step: step + 1, total: items.length, name: items[step]!.title as string }) }),
    }
  }

  return { list, count: computed(() => shown.value.length), drawn }
}
