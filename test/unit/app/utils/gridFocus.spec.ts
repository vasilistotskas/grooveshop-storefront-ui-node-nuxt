import { describe, expect, it } from 'vitest'
import { gridCellFor } from '~/utils/gridFocus'

/** Two grids of three columns, one under the other: five cells, then four. */
const at = (row: number, column: number, name: string) => ({
  name,
  getBoundingClientRect: () => ({ top: row * 50, bottom: row * 50 + 40, left: column * 100 }),
}) as unknown as HTMLElement & { name: string }
const cells = [
  at(0, 0, 'a'), at(0, 1, 'b'), at(0, 2, 'c'),
  at(1, 0, 'd'), at(1, 1, 'e'),
  at(3, 0, 'f'), at(3, 1, 'g'), at(3, 2, 'h'),
  at(4, 0, 'i'),
]
const from = (name: string, key: string) => (gridCellFor(key, cells, cells.find(cell => cell.name === name)!) as { name: string } | undefined)?.name

describe('gridCellFor', () => {
  it.each([
    ['a', 'ArrowRight', 'b'], ['c', 'ArrowRight', 'd'], ['i', 'ArrowRight', 'i'],
    ['d', 'ArrowLeft', 'c'], ['a', 'ArrowLeft', 'a'],
    ['b', 'ArrowDown', 'e'],
    // No cell under it in a short row: the nearest one.
    ['c', 'ArrowDown', 'e'],
    // Into the grid below, in its own column.
    ['e', 'ArrowDown', 'g'], ['h', 'ArrowDown', 'i'], ['i', 'ArrowDown', 'i'],
    ['g', 'ArrowUp', 'e'], ['h', 'ArrowUp', 'e'], ['e', 'ArrowUp', 'b'], ['b', 'ArrowUp', 'a'],
    ['e', 'Home', 'a'], ['e', 'End', 'i'],
  ])('from %s, %s leads to %s', (name, key, to) => {
    expect(from(name, key)).toBe(to)
  })

  it('leaves every other key, and a place that is no cell, alone', () => {
    expect(from('a', 'Enter')).toBeUndefined()
    expect(gridCellFor('ArrowDown', cells, null)).toBeUndefined()
  })
})
