import type { LINK_ROUTES } from '../constants/builder'

/** A link of the standard header: its words' key, and the route it leads to. */
export interface StandardHeaderLink {
  label: string
  route: Exclude<(typeof LINK_ROUTES)[number], '/'>
}

/**
 * The links of a header nobody set, by design: the pages a store has with a
 * feature on (`FEATURE_GATED_ROUTES` hides the others). The headers draw them
 * (`useStandardHeader`), and the editor opens a header nobody saved with them
 * (`builderStandardHeader`), as the footer's are (`standardFooterColumns`).
 * ekfyseosfyteias's header has none of its own: that store sells nothing online.
 */
const STANDARD_HEADERS: { default: readonly StandardHeaderLink[] } & Readonly<Record<string, readonly StandardHeaderLink[]>> = {
  default: [
    { label: 'shop', route: '/products' },
    { label: 'offers', route: '/offers' },
    { label: 'blog', route: '/blog' },
    { label: 'gift_cards', route: '/gift-cards' },
    { label: 'loyalty', route: '/loyalty-program' },
  ],
  webside: [
    { label: 'shop', route: '/products' },
    { label: 'blog', route: '/blog' },
    { label: 'offers', route: '/offers' },
    { label: 'gift_cards', route: '/gift-cards' },
  ],
  ekfyseosfyteias: [],
}

/** The standard header's links in the design `design` (a tenant schema). */
export function standardHeaderLinks(design?: string | null): readonly StandardHeaderLink[] {
  return (design && STANDARD_HEADERS[design]) || STANDARD_HEADERS.default
}
