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
/** The panels beside the one `event` came from, when that is this element's own and not of one inside it. */
const panelsOf = (event: Event, own: string): Element[] => {
  const panel = event.target as Element
  return panel.closest('[data-slot="root"]') === event.currentTarget ? [...panel.parentElement!.children].filter(child => child.matches(PANELS[own]!)) : []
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
export function useElementItems(type: () => string, part: () => UiPart | undefined, { Elements, EmptyNote }: Record<'Elements' | 'EmptyNote', string | ConcreteComponent>) {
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
      ...(hasContent(text) ? [h('p', { class: 'whitespace-pre-line' }, text)] : []),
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
        // The text of a timeline's moment is drawn with its elements.
        ...(main === 'description' && nodes.length > 0 && { description: undefined }),
        ...(!hasContent(item[name]) && !draws.item(list.value!, item) && { [name]: t('builder_canvas.empty_element') }),
        // The component asks for a slot of this name, for the items that have something in it.
        ...((nodes.length > 0 || onCanvas || own === 'stepper' || item === current) && { slot: slot() }),
        value: item.nodeId!,
        source: item,
      }
    })
    /** On the editor's preview the name of a tab or a step takes the press for all of it. */
    const nameOf = (item: DrawnItem) => onCanvas ? h('span', { class: 'after:absolute after:inset-0', ...mark(item.source) }, item[name] as string) : h('span', item[name] as string)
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
        // The browser asks each closed place around what it found, from the inside out. What is asked here is answered here: an accordion around it would take it for its own, and turn.
        onBeforematch: (event: Event) => {
          event.stopPropagation()
          const at = PANELS[own] ? panelsOf(event, own).indexOf(event.target as Element) : -1
          if (at >= 0) chosen.value = [shown.value[at]!.nodeId!]
        },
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
        ...(saidBy && { [slot(saidBy)]: ({ item }) => [item!.source === current ? h('span', { 'aria-current': 'true' }, item![saidBy] as string) : item![saidBy] as VNode] }),
        ...(own === 'tabs' && onCanvas && { default: ({ item }) => [nameOf(item!)] }),
        // The number in the circle of a step is part of what its button is called.
        ...(own === 'stepper' && { [slot(name)]: ({ item }) => [...(item!.icon ? [] : [h('span', { class: 'sr-only' }, `${items.indexOf(item!) + 1}. `)]), nameOf(item!)] }),
      },
      ...(own === 'stepper' && any && step >= 0 && { status: t('elements.step', { step: step + 1, total: items.length, name: items[step]!.title as string }) }),
    }
  }

  return { list, count: computed(() => shown.value.length), drawn }
}
