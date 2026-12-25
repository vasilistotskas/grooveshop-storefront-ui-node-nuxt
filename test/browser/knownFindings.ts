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

const EVERY_STATE = ['desktop light', 'desktop dark', 'phone light', 'phone dark'] as const

export const KNOWN_FINDINGS: readonly KnownFinding[] = [
  // A like button shows its count, which its name holds in parentheses.
  { designs: ['default', 'webside', 'ekfyseosfyteias'], section: 'blog_posts_carousel', rule: 'label-content-name-mismatch', element: 'button "Μου αρέσει (3)"', times: 3, states: ['desktop light', 'desktop dark'], issue: 799 },
  { designs: ['default', 'webside', 'ekfyseosfyteias'], section: 'blog_posts_carousel', rule: 'label-content-name-mismatch', element: 'button "Μου αρέσει (3)"', times: 2, states: ['phone light', 'phone dark'], issue: 799 },
  { designs: ['webside'], section: 'blog_posts_list', rule: 'label-content-name-mismatch', element: 'button "Like (3)"', times: 4, states: EVERY_STATE, issue: 799 },
  // webside's own list has no look: it draws the same cards.
  { designs: ['webside'], section: 'blog_posts_list_magazine', rule: 'label-content-name-mismatch', element: 'button "Like (3)"', times: 4, states: EVERY_STATE, issue: 799 },
  // The row scrolls and nothing in it takes the focus.
  { designs: ['default', 'webside', 'ekfyseosfyteias'], section: 'trust_badges', rule: 'scrollable-region-focusable', element: 'ul.-mx-4', times: 1, states: ['phone light', 'phone dark'], issue: 799 },
  // The language switch shows «EN» and is named «English».
  { designs: ['ekfyseosfyteias'], section: MENUS, rule: 'label-content-name-mismatch', element: 'a "English"', times: 1, states: ['desktop light', 'desktop dark', 'phone menu light', 'phone menu dark'], issue: 799 },
  // The store's name at the top of the phone menu, a link named «Μενού».
  { designs: ['webside'], section: MENUS, rule: 'label-content-name-mismatch', element: 'a "Μενού"', times: 1, states: ['phone menu light', 'phone menu dark'], issue: 799 },
]
