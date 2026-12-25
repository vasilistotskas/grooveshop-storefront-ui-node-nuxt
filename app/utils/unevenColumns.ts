// Whole class strings, so Tailwind sees every one at build time.
const COUNTS: Record<number, string> = {
  1: 'sm:columns-1 md:columns-1 lg:columns-1',
  2: 'sm:columns-2 md:columns-2 lg:columns-2',
  3: 'sm:columns-2 md:columns-2 lg:columns-3',
  4: 'sm:columns-2 md:columns-2 lg:columns-4',
}

/**
 * The classes of a `UPageColumns` that packs a grid's cards in so many columns
 * of uneven height, with the grid's own space between them. The cards are read
 * down each column, which is their order in the page. `row`: on a phone they
 * run in a row to swipe instead (`PageSection/PhoneRow`).
 */
export const unevenColumnsClass = (columns: number, row: boolean): string[] => [
  'gap-5 space-y-5',
  COUNTS[columns] ?? COUNTS[3]!,
  row ? 'max-sm:flex max-sm:space-y-0' : '',
]
