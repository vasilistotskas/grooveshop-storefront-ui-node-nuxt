import type { IconDrawings } from './builder'

/** One entry of a header, mobile or footer menu, as the chrome renders it. */
export interface NavLink {
  /** The node of the link in the store's menu document, for the editor's preview to pick it (`useBuilderMark`). */
  nodeId?: string
  label: string
  /** An internal path. */
  to?: string
  /** An external https URL. */
  href?: string
  icon?: string
}

/** A footer heading with its links. */
export interface NavColumn {
  /** The node of the column in the store's footer document (`NavLink.nodeId`). */
  nodeId?: string
  label: string
  showsMerchantIdentity?: boolean
  children: NavLink[]
}

/**
 * The store's configured menus, by slot. A slot the store has not set is
 * absent, which the chrome reads as "use the built-in menu".
 */
export interface NavigationItems {
  header?: NavLink[]
  mobile?: NavLink[]
  footer?: NavColumn[]
  /** The node of each configured menu, by slot (`NavLink.nodeId`). */
  nodes?: Partial<Record<NavigationSlot, string>>
  /** The icons its links draw that the app does not hold (`resolveIcons`); left out when there are none. */
  icons?: IconDrawings
}

/** The menus a store configures: the header, the mobile menu and the footer. */
export type NavigationSlot = 'header' | 'mobile' | 'footer'
