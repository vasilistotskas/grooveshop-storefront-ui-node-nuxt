import type { Design } from './store'

/** The header, the phone menu and the footer, in `section`'s place: the chrome draws them on every page. */
export const MENUS = 'menus'

/**
 * What axe finds today, each with the issue that fixes it. The check compares
 * exactly: a finding that is not here fails, and so does an entry that no
 * longer occurs, so a fix removes its entry in the same pull request.
 */
export interface KnownFinding {
  designs: readonly Design[]
  /** The block type, or `MENUS`. */
  section: string
  /** axe's rule. */
  rule: string
  /** The element that breaks it, as the check names it (`elementOf`), and how many of it do in each of `states`. */
  element: string
  times: number
  states: readonly string[]
  issue: number
}

const LIGHT = ['desktop light', 'phone light']
const EVERY = ['desktop light', 'desktop dark', 'phone light', 'phone dark']
const contrast = { rule: 'color-contrast', times: 1, issue: 847 }

export const KNOWN_FINDINGS: readonly KnownFinding[] = [
  // The name and price of a sold-out variant, faded.
  ...['the product page', 'the product page without reviews'].flatMap(section => ['span.text-sm', 'span.font-mono']
    .map(element => ({ ...contrast, designs: ['default', 'ekfyseosfyteias'] as const, section, element, states: EVERY }))),
  // webside: the soft badges of the reduction and the stock, and the offers' end date and kind.
  ...['the product page', 'the product page without reviews', 'the product page, sold out'].flatMap(section => ['span.font-medium', 'span.flex', 'span.inline-flex']
    .map(element => ({ ...contrast, designs: ['webside'] as const, section, element, states: LIGHT }))),
  // webside: the price of the variant chosen.
  ...['the product page', 'the product page without reviews']
    .map(section => ({ ...contrast, designs: ['webside'] as const, section, element: 'span.text-xs', states: LIGHT })),
]
