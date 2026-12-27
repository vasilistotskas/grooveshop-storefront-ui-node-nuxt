import { isStaticLayoutPageType } from './staticLayoutRoutes'
import type { StaticLayoutPageType } from './staticLayoutRoutes'

/** The page types without a trail (home, then where the page stands) that a store can leave out, in every design and in one alone: their body draws none, or, for webside's sign-in and sign-up, one that is the page's own. */
const NO_TRAIL: ReadonlySet<StaticLayoutPageType> = new Set<StaticLayoutPageType>(['home', 'message', 'not-found', 'blog-post-middle', 'checkout', 'checkout-success', 'account', 'account-page', 'sign-in', 'sign-up'])
const NO_TRAIL_IN: Readonly<Record<string, ReadonlySet<StaticLayoutPageType>>> = {
  webside: new Set<StaticLayoutPageType>(['products-category', 'offers', 'gift-cards']),
}

/** Whether the page `name` has a trail at its top in the design `design` (a tenant schema): what the editor offers to leave out. A page the store made has none there. */
export function pageHasTrail(name: string, design?: string | null): boolean {
  return isStaticLayoutPageType(name) && !NO_TRAIL.has(name) && !(design && NO_TRAIL_IN[design]?.has(name))
}
