import type { ConcreteComponent, VNode } from 'vue'
import { h } from 'vue'

type Drawer = string | ConcreteComponent

/** What an element drawn from data gets of it: props and slots of its component, and what stands around it. */
interface DrawnData {
  props: Record<string, unknown>
  // Each component gives its slots a scope of its own.
  slots?: Record<string, (scope: never) => VNode[]>
  around?: (drawn: VNode) => VNode
  /** How many items of its list are drawn, for a component laid out by them. */
  count?: number
}

/** An item of a tree as `UTree` takes it. */
interface TreeNode extends Record<string, unknown> { value: string, source: UiPart, children?: TreeNode[] }
/** What `UTree` tells of an item that is drawn, and the classes of its parts. */
interface TreeRow { item: TreeNode, expanded?: boolean, ui: Record<string, (given?: object) => string> }
/** Enter and Space on an item reach the tree, which follows no link and opens no level by them: they press the row. */
const pressRow = (event: CustomEvent<{ originalEvent: Event }>) => {
  event.preventDefault()
  const { originalEvent: { type, target } } = event.detail
  if (type === 'keydown') (target as HTMLElement).closest<HTMLElement>('a, button')?.click()
}
/** The browser's own search finds what is in a closed level, and opens it, where the browser can. */
const findable = ({ el }: VNode) => (el as HTMLElement).setAttribute('hidden', 'until-found')

/** The colours of the library for what a merchant gave none, and how much of each is left: with the colour of a title mixed in they stand out from any ground of a section, light or dark. */
const CHART_COLORS = 6
const COLOR_LEFT = 70
const standingOut = (color: string, left = COLOR_LEFT) => `color-mix(in oklab, ${color} ${left}%, var(--ui-text-highlighted))`

/** How many columns a row has a text for, and how many series a point has a number for (`GROUPS`). */
const PLACES = { cells: 8, values: 6 } as const

/**
 * The elements a merchant fills with data: a table, a chart, a tree and the
 * two bars. What is half filled is left out, and noted on the editor's preview;
 * a text of the store is always drawn as text, never as HTML.
 */
export function useElementData(type: () => string, part: () => UiPart | undefined, { Scroll, Numbers, Icon, Link, Plan }: Record<'Scroll' | 'Numbers' | 'Icon' | 'Link' | 'Plan', Drawer>, level: () => number) {
  const { t, locale } = useI18n({ useScope: 'global' })
  const mark = useBuilderMark()
  const draws = useElementDraws()
  const onCanvas = useBuilderSurface() === 'canvas'
  const { icons } = useAppConfig().ui
  /** The levels of a tree that are open, once the visitor has opened or closed one. */
  const opened = shallowRef<string[]>()
  const calm = import.meta.client ? useMediaQuery('(prefers-reduced-motion: reduce)') : ref(false)

  const drawnOf = (list: UiListBinding, items: unknown) => (items as UiPart[] | undefined ?? []).filter(item => onCanvas || draws.item(list, item))
  const listOf = (prop: string) => drawnOf(UI_BINDINGS[type()]!.lists!.find(list => list.prop === prop)!, part()?.[prop])
  /** What a merchant wrote, or on the editor's preview that it has no name yet, in two words: a sentence would push the names beside it out of their place. */
  const named = (words: unknown) => hasContent(words) ? words as string : t('builder_canvas.unnamed')
  /** On the editor's preview the words of an item are what picks it, and its text mark lets it be typed over. */
  const picked = (item: UiPart, words: unknown, pointer?: SettingsPointer) => [mark.onCanvas ? h('span', { ...mark(item), [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text(pointer) }, words as string) : words as VNode]

  const DRAWN: Readonly<Record<string, (settingsOf: (item: UiPart) => Record<string, unknown>) => DrawnData>> = {
    table: () => {
      const columns = listOf('columns').filter(({ place }) => (place as number) < PLACES.cells)
      const rows = listOf('data')
      const cell = (row: UiPart, column: UiPart) => (row.cells as Record<string, string> | undefined)?.[`c${(column.place as number) + 1}`]
      const side = { center: 'text-center', end: 'text-end tabular-nums' }
      return {
        props: {
          columns: columns.map((column) => {
            const placed = side[column.align as keyof typeof side]
            return { id: column.nodeId, header: named(column.label), accessorFn: (row: UiPart) => cell(row, column), meta: { class: { th: placed, td: placed } } }
          }),
          data: rows,
        },
        ...(mark.onCanvas && { slots: {
          ...(hasContent(part()?.caption) && { caption: () => [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: '/caption' }, part()!.caption as string)] }),
          ...Object.fromEntries(columns.flatMap((column, at) => [
            [`${column.nodeId}-header`, () => picked(column, named(column.label), '/label')],
            [`${column.nodeId}-cell`, ({ row }: { row: { original: UiPart } }) => picked(row.original, at === 0 && !hasContent(row.original.cells) ? t('builder_canvas.empty_row') : cell(row.original, column) ?? '', `/cells/c${(column.place as number) + 1}` as SettingsPointer)],
          ])),
        } }),
        around: drawn => h(Scroll as ConcreteComponent, { label: part()?.caption || t('elements.table') }, { default: () => [drawn] }),
      }
    },
    chart: () => {
      const all = listOf('categories').filter(({ place }) => (place as number) < PLACES.values)
      const points = listOf('data')
      const label = part()?.ariaLabel as string | undefined || all.map(({ label }) => label).join(', ')
      /** Two points of one name are two points: the chart tells them apart by it, so the later ones get a mark nobody sees. */
      const names = new Map<string, number>()
      const nameOf = (words: string) => {
        const before = names.get(words) ?? 0
        names.set(words, before + 1)
        return `${words}${'\u200B'.repeat(before)}`
      }
      // A ring shows how one whole is shared: one series, and what has a part in it. All the numbers are in the table.
      const ring = part()?.type === 'donut'
      const series = ring ? [ringSeries(part()!)!] : all
      const shown = ring ? points.filter(point => ringShare(part()!, point)) : points
      // A line needs two numbers beside each other: one that stands alone is a dot, or it would not be seen.
      const says = (at: number, one: UiPart) => shown[at] !== undefined && chartNumber(shown[at], one) !== undefined
      const alone = !ring && part()?.type !== 'bar' && series.some(one => shown.some((_, at) => says(at, one) && !says(at - 1, one) && !says(at + 1, one)))
      return {
        props: {
          index: 'name',
          categories: series.map(({ place, label, color }) => ({ key: `v${(place as number) + 1}`, label: named(label), color: color && color !== 'neutral' ? standingOut(`var(--ui-${color})`) : color })),
          // A ring has a colour for each part: each time round the colours are nearer to the title's.
          colors: Array.from({ length: Math.max(CHART_COLORS, ring ? shown.length : 0) }, (_, at) => standingOut(`var(--ui-chart-${at % CHART_COLORS + 1})`, Math.round(COLOR_LEFT * 0.65 ** Math.floor(at / CHART_COLORS)))),
          ...(alone && { type: 'line', points: true }),
          data: shown.map(({ label, values }) => ({ name: nameOf(named(label)), ...values as object })),
          ariaLabel: label,
          transition: part()?.transition !== false && !calm.value,
        },
        around: drawn => h('div', { ...mark(part()), class: 'flex w-full flex-col gap-3' }, [
          ...(part()?.ariaLabel ? [h('p', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/ariaLabel'), class: 'text-sm font-medium text-highlighted' }, label)] : []),
          drawn,
          h(Numbers as ConcreteComponent, { series: all, points, label })]),
      }
    },
    tree: (settingsOf) => {
      const list = UI_BINDINGS.tree!.lists![0]!
      const nodesOf = (items: unknown): TreeNode[] => drawnOf(list, items).map((item) => {
        const { children: _, label, ...settings } = settingsOf(item)
        const children = nodesOf(item.children)
        return {
          ...settings,
          label: named(label),
          value: item.nodeId!,
          source: item,
          ...(children.length > 0 && { children }),
          // Nothing is chosen in it: a press opens an item, or follows its link.
          onSelect: pressRow,
        }
      })
      const items = nodesOf(part()?.items)
      const everyOne = (nodes: TreeNode[]): TreeNode[] => nodes.flatMap(node => [node, ...everyOne(node.children ?? [])])
      const open = onCanvas ? everyOne(items) : everyOne(items).filter(({ defaultExpanded }) => defaultExpanded)
      const expanded = (!onCanvas && opened.value) || open.map(({ value }) => value)
      const { style, disabled, trailingIcon = icons.chevronDown, expandedIcon = icons.folderOpen, collapsedIcon = icons.folder } = part() as UiPart & Partial<Record<string, string>>
      const chosen = styleClasses(style)
      const iconOf = (name: unknown, className: string) => name ? [h(Icon as ConcreteComponent, { name, class: className })] : []

      /** One that holds others opens them; one that holds none is a link where it leads somewhere, and else a line of text: no button that does nothing. */
      const rowOf = ({ item, expanded, ui }: TreeRow, opens = item.children !== undefined) => {
        const off = !!(item.disabled || disabled)
        const inside = [
          ...iconOf(item.icon ?? (item.children && (expanded ? expandedIcon : collapsedIcon)), ui.linkLeadingIcon!({ class: chosen?.linkLeadingIcon })),
          h('span', { ...mark(item.source), [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/label'), class: ui.linkLabel!({ class: ['whitespace-normal wrap-anywhere', chosen?.linkLabel] }) }, item.label as string),
          h('span', { class: ui.linkTrailing!({ class: chosen?.linkTrailing }) }, iconOf(item.trailingIcon ?? (item.children && trailingIcon), ui.linkTrailingIcon!({ class: chosen?.linkTrailingIcon }))),
        ]
        const linked = !item.children && item.to !== undefined && !off
        const classes = ui.link!({ class: ['text-start', linked && 'underline underline-offset-4', chosen?.link], selected: false, disabled: off })
        if (linked) return h(Link as ConcreteComponent, { to: item.to as string, class: classes }, { default: () => inside })
        return opens ? h('button', { type: 'button', disabled: off, class: classes }, inside) : h('div', { class: classes }, inside)
      }
      /** A level that is closed stays in the page, hidden, as the closed panels of tabs do. */
      const closed = (parent: TreeNode, ui: TreeRow['ui']): VNode => h('ul', {
        'key': 'closed',
        // No part of the tree until it is opened.
        'role': 'presentation',
        'hidden': true,
        'onVnodeMounted': findable,
        'onVnodeUpdated': findable,
        'data-level': parent.value,
      }, parent.children!.map(item => h('li', { key: item.value }, [rowOf({ item, ui }, false), ...(item.children ? [closed(item, ui)] : [])])))

      return {
        props: {
          items,
          'label': undefined,
          'aria-label': part()?.label || t('elements.tree'),
          'getKey': ({ value }: TreeNode) => value,
          expanded,
          // What the browser found is in closed levels: each opens, whichever of them it asked (`useElementItems`).
          'onBeforematchCapture': (event: Event) => {
            const levels: string[] = []
            for (let level = (event.target as Element).closest<HTMLElement>('[data-level]'); level; level = level.parentElement!.closest<HTMLElement>('[data-level]')) levels.push(level.dataset.level!)
            opened.value = [...new Set([...opened.value ?? expanded, ...levels])]
            event.stopPropagation()
          },
          'onUpdate:expanded': (next: string[]) => {
            opened.value = next
          },
        },
        slots: {
          'item-wrapper': (row: TreeRow) => [rowOf(row), ...(row.item.children && !row.expanded ? [closed(row.item, row.ui)] : [])],
        },
      }
    },
    pricing_plans: () => {
      const across = part()?.orientation === 'vertical'
      const plans = listOf('plans')
      return {
        count: plans.length,
        props: { orientation: across ? 'vertical' : 'horizontal' },
        slots: { default: () => plans.map(plan => h(Plan as ConcreteComponent, { key: plan.nodeId, plan, across, level: level() })) },
        around: drawn => h('div', { class: '@container w-full' }, [drawn]),
      }
    },
    progress: () => {
      const { label, modelValue, status } = part()!
      return {
        // Its name and number stand over it, so both are read whatever the length of the bar.
        props: { label: undefined, status: undefined, getValueLabel: () => label },
        around: drawn => h('div', { class: 'flex w-full flex-col gap-2' }, [
          h('p', { class: 'flex justify-between gap-4 text-sm text-toned' }, [h('span', { ...mark(part()), [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/label') }, label as string), ...(status === false ? [] : [h('span', { class: 'shrink-0 tabular-nums' }, new Intl.NumberFormat(locale.value, { style: 'percent' }).format((modelValue as number) / 100))])]),
          drawn,
        ]),
      }
    },
    progress_group: settingsOf => ({
      props: { items: listOf('items').map(item => ({ ...settingsOf(item), label: named(item.label), source: item })) },
      ...(mark.onCanvas && { slots: { 'item-label': ({ item }: { item: { source: UiPart, label: string } }) => picked(item.source, item.label, '/label') } }),
    }),
  }

  return (settingsOf: (item: UiPart) => Record<string, unknown>): DrawnData | undefined => DRAWN[type()]?.(settingsOf)
}
