import { splitLocale } from '~~/shared/i18n/localeFromPath'
import type { NavLink } from '../types/navigation'

export interface FooterLink {
  /** The node of the link in the store's footer menu, for the editor's preview (`NavLink.nodeId`). */
  nodeId?: string
  label: string
  to: string
  /** A leading icon the store chose for the link (`nav_link`'s `icon`). */
  icon?: string
}

export interface FooterLinkColumn {
  /** The node of the column in the store's footer menu (`NavColumn.nodeId`). */
  nodeId?: string
  label: string
  /** The store draws its seller details under this column (`NavigationColumn.shows_merchant_identity`). */
  showsMerchantIdentity?: boolean
  children: FooterLink[]
}

/**
 * Drop a ContentPage from the Pages column when the base columns
 * already link its route.
 *
 * One destination, one footer link. Two entries pointing at the same
 * path are the same page under two headings, and the operator's own
 * column is the one that survives: it is the label and the placement
 * they chose, where "Σελίδες" is a generated catch-all.
 *
 * Suppression is conditional on the base actually carrying the link,
 * never unconditional — an operator-configured footer may omit a page
 * entirely, and filtering blindly would remove the only route to a
 * document the law requires to be reachable. That condition is the
 * whole guard, which is why this no longer special-cases the legal
 * slugs: restricting it to them left `/info/faq` and
 * `/info/shipping-info` listed twice in demo's footer, once in the
 * operator's "Εξυπηρέτηση" column and once in "Σελίδες".
 *
 * Paths are compared with the locale prefix stripped. The base carries
 * the footer menu's paths unprefixed while the Pages column is
 * built with `localePath()`, so on a tenant serving a second locale
 * `/terms-of-use` and `/en/terms-of-use` are the same destination
 * spelled two ways, and a raw string comparison silently stops
 * deduplicating the moment a store enables `en`.
 *
 * Pure so it can be tested without a Nuxt context — the previous
 * version lived inline in the composable and was covered only by
 * source-text assertions, which pass happily while the behaviour is
 * broken.
 */
export function dedupeFooterContentPages(
  base: readonly FooterLinkColumn[],
  children: readonly FooterLink[],
): FooterLink[] {
  const linkedRoutes = new Set(
    base.flatMap(column =>
      column.children.map(child => splitLocale(child.to).route),
    ),
  )

  return children.filter(
    child => !linkedRoutes.has(splitLocale(child.to).route),
  )
}

/** A link of the store's menu as the footers draw it. */
export const footerLinkOf = ({ nodeId, label, to, href, icon }: NavLink): FooterLink => ({ nodeId, label, to: to ?? href ?? '/', icon })

/**
 * What a footer links besides its columns: the store's published content
 * pages, then its legal texts, each only where nothing before it leads there.
 * So the terms, the privacy policy and the cookie policy are in every footer,
 * though a store's menu leaves them out or its pages could not be read.
 */
export function unlinkedFooterPages(base: readonly FooterLinkColumn[], contentPages: readonly FooterLink[], legal: readonly FooterLink[]): FooterLink[] {
  const pages = dedupeFooterContentPages(base, contentPages)
  return [...pages, ...dedupeFooterContentPages([...base, { label: '', children: pages }], legal)]
}
