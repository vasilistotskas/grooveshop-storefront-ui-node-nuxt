import type { ConcreteComponent, VNode } from 'vue'
import { h } from 'vue'

type Drawer = string | ConcreteComponent

/** What an element drawn from data gets of it: props and slots of its component, and what stands around it. */
interface DrawnData {
  props: Record<string, unknown>
  // Each component gives its slots a scope of its own.
  slots?: Record<string, (scope: never) => VNode[]>
  around?: (drawn: VNode) => VNode
}

/** An item of a tree as `UTree` takes it. */
interface TreeNode extends Record<string, unknown> { value: string, source: UiPart, children?: TreeNode[] }

/** How many columns a row has a text for, and how many series a point has a number for (`GROUPS`). */
const PLACES = { cells: 8, values: 6 } as const

/**
 * The elements a merchant fills with data: a table, a chart, a tree and the
 * two bars. What is half filled is left out, and noted on the editor's preview;
 * a text of the store is always drawn as text, never as HTML.
 */
export function useElementData(type: () => string, part: () => UiPart | undefined, { Scroll, Numbers, Icon, Link }: Record<'Scroll' | 'Numbers' | 'Icon' | 'Link', Drawer>) {
  const { t, locale } = useI18n({ useScope: 'global' })
  const mark = useBuilderMark()
  const draws = useElementDraws()
  const onCanvas = useBuilderSurface() === 'canvas'
  const calm = import.meta.client ? useMediaQuery('(prefers-reduced-motion: reduce)') : ref(false)

  const drawnOf = (list: UiListBinding, items: unknown) => (items as UiPart[] | undefined ?? []).filter(item => onCanvas || draws.item(list, item))
  const listOf = (prop: string) => drawnOf(UI_BINDINGS[type()]!.lists!.find(list => list.prop === prop)!, part()?.[prop])
  /** What a merchant wrote, or on the editor's preview a note that it is missing. */
  const named = (words: unknown) => hasContent(words) ? words as string : t('builder_canvas.empty_element')
  /** On the editor's preview the words of an item are what picks it. */
  const picked = (item: UiPart, words: unknown) => [onCanvas ? h('span', mark(item), words as string) : words as VNode]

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
        ...(onCanvas && { slots: Object.fromEntries(columns.flatMap((column, at) => [
          [`${column.nodeId}-header`, () => picked(column, named(column.label))],
          [`${column.nodeId}-cell`, ({ row }: { row: { original: UiPart } }) => picked(row.original, at === 0 && !hasContent(row.original.cells) ? named(undefined) : cell(row.original, column) ?? '')],
        ])) }),
        around: drawn => h(Scroll as ConcreteComponent, { label: part()?.caption || t('elements.table') }, { default: () => [drawn] }),
      }
    },
    chart: () => {
      const series = listOf('categories').filter(({ place }) => (place as number) < PLACES.values)
      const points = listOf('data')
      const label = part()?.ariaLabel as string | undefined || series.map(({ label }) => label).join(', ')
      /** Two points of one name are two points: the chart tells them apart by it, so the later ones get a mark nobody sees. */
      const names = new Map<string, number>()
      const nameOf = (words: string) => {
        const before = names.get(words) ?? 0
        names.set(words, before + 1)
        return `${words}${'\u200B'.repeat(before)}`
      }
      // A ring shows how one whole is shared: its first series, and no part of less than nothing, which there is no drawing of. All the numbers are in the table.
      const ring = part()?.type === 'donut'
      const shares = ({ values }: UiPart) => !ring || ((values as Record<string, number> | undefined)?.[`v${(series[0]?.place as number) + 1}`] ?? 0) > 0
      return {
        props: {
          index: 'name',
          categories: (ring ? series.slice(0, 1) : series).map(({ place, label, color }) => ({ key: `v${(place as number) + 1}`, label: named(label), color })),
          data: points.filter(shares).map(({ label, values }) => ({ name: nameOf(named(label)), ...values as object })),
          ariaLabel: label,
          transition: part()?.transition !== false && !calm.value,
        },
        around: drawn => h('div', { class: 'flex w-full flex-col gap-3' }, [drawn, h(Numbers as ConcreteComponent, { series, points, label })]),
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
          ...(children.length > 0 ? { children } : { slot: 'end' }),
          // Nothing is chosen in it: a press opens an item, or follows its link.
          onSelect: (event: Event) => event.preventDefault(),
        }
      })
      const items = nodesOf(part()?.items)
      const everyOne = (nodes: TreeNode[]): string[] => nodes.flatMap(({ value, children = [] }) => [value, ...everyOne(children)])
      return {
        props: {
          items,
          'label': undefined,
          'aria-label': part()?.label || t('elements.tree'),
          'getKey': ({ value }: TreeNode) => value,
          ...(onCanvas && { expanded: everyOne(items) }),
        },
        slots: {
          // One that holds no other is a link where it leads somewhere, and else a line of text: no button that does nothing.
          'end-wrapper': ({ item, ui }: { item: TreeNode, ui: Record<string, (given?: object) => string> }) => {
            const chosen = styleClasses(part()?.style)
            const inside = [
              ...(item.icon ? [h(Icon as ConcreteComponent, { name: item.icon as string, class: ui.linkLeadingIcon!({ class: chosen?.linkLeadingIcon }) })] : []),
              h('span', { ...mark(item.source), class: ui.linkLabel!({ class: ['whitespace-normal wrap-anywhere', chosen?.linkLabel] }) }, item.label as string),
              ...(item.trailingIcon ? [h(Icon as ConcreteComponent, { name: item.trailingIcon as string, class: ui.linkTrailingIcon!({ class: ['ms-auto', chosen?.linkTrailingIcon] }) })] : []),
            ]
            const linked = item.to !== undefined && !item.disabled
            const classes = ui.link!({ class: [linked && 'underline underline-offset-4', chosen?.link], selected: false, disabled: item.disabled })
            return [linked ? h(Link as ConcreteComponent, { to: item.to as string, class: classes }, { default: () => inside }) : h('div', { class: classes }, inside)]
          },
          ...(onCanvas && { 'item-label': ({ item }: { item: TreeNode }) => picked(item.source, item.label) }),
        },
      }
    },
    progress: () => {
      const { label, modelValue, status } = part()!
      return {
        // Its name and number stand over it, so both are read whatever the length of the bar.
        props: { label: undefined, status: undefined, getValueLabel: () => label },
        around: drawn => h('div', { class: 'flex w-full flex-col gap-2' }, [
          h('p', { class: 'flex justify-between gap-4 text-sm text-toned' }, [h('span', label as string), ...(status === false ? [] : [h('span', { class: 'shrink-0 tabular-nums' }, new Intl.NumberFormat(locale.value, { style: 'percent' }).format((modelValue as number) / 100))])]),
          drawn,
        ]),
      }
    },
    progress_group: settingsOf => ({
      props: { items: listOf('items').map(item => ({ ...settingsOf(item), label: named(item.label), source: item })) },
      ...(onCanvas && { slots: { 'item-label': ({ item }: { item: { source: UiPart, label: string } }) => picked(item.source, item.label) } }),
    }),
  }

  return (settingsOf: (item: UiPart) => Record<string, unknown>): DrawnData | undefined => DRAWN[type()]?.(settingsOf)
}
