<script lang="ts" setup generic="T extends Record<string, unknown>">
import type { TableColumn, TableRow } from '#ui/types'

/**
 * The account area's table. Where its own box is narrower than `stackBelow`
 * (a phone, a half-width column of a desktop) the `under` columns are hidden
 * and each cell of theirs is written under the `main` one, so the row's last
 * column, its menu, is never off screen. A column's cell is one
 * `<id>-cell` slot, drawn in both places: `stacked` says it is under the main
 * one, where it has no header to name it.
 */
const props = defineProps<{
  columns: TableColumn<T>[]
  data: T[]
  main: string
  under: string[]
  stackBelow: 'lg' | '2xl'
}>()

const slots = defineSlots<{
  [cell: `${string}-cell`]: (props: { row: TableRow<T>, stacked: boolean }) => unknown
  empty?: () => unknown
}>()

// Whole class names, for Tailwind to find.
const HIDDEN_WHEN_NARROW = { 'lg': '@max-lg:hidden', '2xl': '@max-2xl:hidden' } as const
const HIDDEN_WHEN_WIDE = { 'lg': '@lg:hidden', '2xl': '@2xl:hidden' } as const

const drawn = computed(() => props.columns.map((column) => {
  const id = column.id ?? ('accessorKey' in column ? String(column.accessorKey) : '')
  const hidden = props.under.includes(id) ? HIDDEN_WHEN_NARROW[props.stackBelow] : ''
  return { ...column, meta: { class: { th: hidden, td: `whitespace-normal ${hidden}` } } }
}))

// The main column is drawn here, its own slot included.
const otherCells = computed(() => Object.keys(slots).filter(
  (name): name is `${string}-cell` => name.endsWith('-cell') && name !== `${props.main}-cell`,
))
</script>

<template>
  <UTable
    :columns="drawn"
    :data="data"
    class="@container"
  >
    <template
      v-for="name in otherCells"
      :key="name"
      #[name]="{ row }"
    >
      <slot :name="name" :row="row" :stacked="false" />
    </template>
    <template #[`${main}-cell`]="{ row }">
      <slot :name="`${main}-cell`" :row="row" :stacked="false">
        <!-- A value with no space in it, an address, breaks anywhere. -->
        <span class="wrap-anywhere">{{ row.original[main] }}</span>
      </slot>
      <span
        data-slot="under"
        class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
        :class="HIDDEN_WHEN_WIDE[stackBelow]"
      >
        <template v-for="id in under" :key="id">
          <slot :name="`${id}-cell`" :row="row" :stacked="true" />
        </template>
      </span>
    </template>
    <template v-if="slots.empty" #empty>
      <slot name="empty" />
    </template>
  </UTable>
</template>
