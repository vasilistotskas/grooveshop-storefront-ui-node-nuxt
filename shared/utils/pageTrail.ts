import type { StaticLayoutPageType } from './staticLayoutRoutes'

/** The page types whose body draws no trail (home, then where the page stands), in every design and in one alone. */
const NO_TRAIL: ReadonlySet<StaticLayoutPageType> = new Set<StaticLayoutPageType>(['home', 'message', 'not-found', 'blog-post-middle', 'account', 'account-page', 'sign-in', 'sign-up'])
const NO_TRAIL_IN: Readonly<Record<string, ReadonlySet<StaticLayoutPageType>>> = {
  webside: new Set<StaticLayoutPageType>(['products-category', 'offers', 'gift-cards']),
}

/** Whether a page of the type `pageType` has a trail in the design `design` (a tenant schema): what the editor offers to leave out. A page the store made has none. */
export function pageHasTrail(pageType: StaticLayoutPageType, design?: string | null): boolean {
  return !NO_TRAIL.has(pageType) && !(design && NO_TRAIL_IN[design]?.has(pageType))
}
