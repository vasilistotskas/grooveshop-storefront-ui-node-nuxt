/**
 * The cell a key leads to from `current`, in cells laid out in rows: left and
 * right to the neighbour, up and down to the nearest one of the next row,
 * Home and End to the first and the last. Rows are read off the screen, so it
 * holds whatever number of columns the width gives, and over several grids
 * under one another. `undefined` for any other key, or a `current` that is no
 * cell.
 */
export function gridCellFor(key: string, cells: readonly HTMLElement[], current: Element | null): HTMLElement | undefined {
  const at = cells.findIndex(cell => cell === current)
  if (at < 0) return undefined
  const from = cells[at]!.getBoundingClientRect()
  const inRow = (row: readonly HTMLElement[], first: HTMLElement | undefined) => {
    if (!first) return undefined
    const { top } = first.getBoundingClientRect()
    const away = (cell: HTMLElement) => Math.abs(cell.getBoundingClientRect().left - from.left)
    return row.filter(cell => Math.abs(cell.getBoundingClientRect().top - top) < 1).reduce((near, cell) => away(cell) < away(near) ? cell : near)
  }
  switch (key) {
    case 'ArrowRight': return cells[Math.min(at + 1, cells.length - 1)]
    case 'ArrowLeft': return cells[Math.max(at - 1, 0)]
    case 'Home': return cells[0]
    case 'End': return cells.at(-1)
    case 'ArrowDown': {
      const below = cells.slice(at + 1).filter(cell => cell.getBoundingClientRect().top >= from.bottom)
      return inRow(below, below[0]) ?? cells.at(-1)
    }
    case 'ArrowUp': {
      const above = cells.slice(0, at).filter(cell => cell.getBoundingClientRect().bottom <= from.top)
      return inRow(above, above.at(-1)) ?? cells[0]
    }
    default: return undefined
  }
}
