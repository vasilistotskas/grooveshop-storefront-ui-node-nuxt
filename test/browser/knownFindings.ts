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

const LIGHT_AND_DARK = ['desktop light', 'desktop dark', 'phone light', 'phone dark']

export const KNOWN_FINDINGS: readonly KnownFinding[] = [
  // The steps of the gift card purchase, whose name leaves out the number they show.
  { designs: ['default'], section: 'the gift cards', rule: 'label-content-name-mismatch', element: 'button.rounded-full', times: 3, states: LIGHT_AND_DARK, issue: 867 },
  { designs: ['ekfyseosfyteias'], section: 'the gift cards', rule: 'label-content-name-mismatch', element: 'button.rounded-full', times: 3, states: [...LIGHT_AND_DARK, 'high contrast light', 'high contrast dark'], issue: 867 },
  // webside: the note under an offer.
  { designs: ['webside'], section: 'the offers', rule: 'color-contrast', element: 'p.flex', times: 1, states: ['desktop light', 'phone light'], issue: 867 },
  // A text of the store in a fixed dark shade, on high contrast's black.
  ...['h1.text-primary-950', 'h2.undefined', 'p.undefined'].map(element => ({ designs: ['ekfyseosfyteias'] as const, section: 'a text of the store', rule: 'color-contrast', element, times: 1, states: ['high contrast light'], issue: 867 })),
]
