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

const DESKTOP = ['desktop light', 'desktop dark']
const PHONE = ['phone light', 'phone dark']
const HIGH_CONTRAST = ['high contrast light', 'high contrast dark']
const LISTS = ['the product list', 'the product list under a hero', 'a category']

export const KNOWN_FINDINGS: readonly KnownFinding[] = [
  // The filters: the tree of the categories, the switches and the handles of the price.
  ...LISTS.flatMap(section => ['a.outline-primary/25', 'button.group/switch', 'span "Ελάχιστο"', 'span "Μέγιστο"'].flatMap(element => [
    { designs: ['default'], section, rule: 'target-size', element, times: 1, states: DESKTOP, issue: 853 } as const,
    { designs: ['ekfyseosfyteias'], section, rule: 'target-size', element, times: 1, states: [...DESKTOP, ...HIGH_CONTRAST], issue: 853 } as const,
  ])),
  // The button that opens them on a phone, named with other words than it shows.
  ...LISTS.map(section => ({ designs: ['default', 'ekfyseosfyteias'] as const, section, rule: 'label-content-name-mismatch', element: 'button "Άνοιγμα φίλτρων"', times: 1, states: PHONE, issue: 853 })),
  // webside: the button that clears the search field.
  { designs: ['webside'], section: 'the search', rule: 'button-name', element: 'button.rounded-md', times: 1, states: [...DESKTOP, ...PHONE], issue: 853 },
  // The steps of the gift card purchase, whose name leaves out the number they show.
  { designs: ['default'], section: 'the gift cards', rule: 'label-content-name-mismatch', element: 'button.rounded-full', times: 3, states: [...DESKTOP, ...PHONE], issue: 867 },
  { designs: ['ekfyseosfyteias'], section: 'the gift cards', rule: 'label-content-name-mismatch', element: 'button.rounded-full', times: 3, states: [...DESKTOP, ...PHONE, ...HIGH_CONTRAST], issue: 867 },
  // webside: the note under an offer.
  { designs: ['webside'], section: 'the offers', rule: 'color-contrast', element: 'p.flex', times: 1, states: ['desktop light', 'phone light'], issue: 867 },
  // A text of the store in a fixed dark shade, on high contrast's black.
  ...['h1.text-primary-950', 'h2.undefined', 'p.undefined'].map(element => ({ designs: ['ekfyseosfyteias'] as const, section: 'a text of the store', rule: 'color-contrast', element, times: 1, states: ['high contrast light'], issue: 867 })),
]
