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

export const KNOWN_FINDINGS: readonly KnownFinding[] = []
