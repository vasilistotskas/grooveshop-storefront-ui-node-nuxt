import type { BuilderSection, IconDrawings } from './builder'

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
  /** Its place in the store's menu, where a column before it is not drawn (all its links lead nowhere): the default footer sets its first two apart. */
  place?: number
  children: NavLink[]
}

/** What a store leaves out of its header, or chooses for it (`header_menu`'s settings); a part that is not named shows. */
export interface HeaderSettings {
  hideFavourites?: boolean
  hideLanguages?: boolean
  hideColorMode?: boolean
  /** The header goes up with the page, in place of following it. */
  scrollsAway?: boolean
}

/** The parts of the footer a store leaves out (`footer_menu`'s settings); one that is not named shows. */
export interface FooterSettings {
  hideIntro?: boolean
  hideNewsletter?: boolean
  hideSocials?: boolean
  hideHours?: boolean
  hidePayments?: boolean
  hideLanguages?: boolean
  hideColorMode?: boolean
}

/**
 * The store's configured menus, by slot. A slot the store has not set is
 * absent, which the chrome reads as "use the built-in menu".
 */
export interface NavigationItems {
  header?: NavLink[]
  mobile?: NavLink[]
  footer?: NavColumn[]
  /** What the store leaves out of its footer; absent when it leaves out nothing. */
  footerSettings?: FooterSettings
  /** What the store leaves out of its header or chooses for it; absent when nothing. */
  headerSettings?: HeaderSettings
  /** The store's own sections over and under its header, and its footer; absent when there are none. */
  headerAbove?: BuilderSection[]
  headerBelow?: BuilderSection[]
  footerAbove?: BuilderSection[]
  footerBelow?: BuilderSection[]
  /** One of those sections could not read what it shows: the answer, and the page drawn from it, is kept in no cache. */
  readFailed?: true
  /** The node of each configured menu, by slot (`NavLink.nodeId`). */
  nodes?: Partial<Record<NavigationSlot, string>>
  /** The icons its links draw that the app does not hold (`resolveIcons`); left out when there are none. */
  icons?: IconDrawings
}

/** The menus a store configures: the header, the mobile menu and the footer. */
export type NavigationSlot = 'header' | 'mobile' | 'footer'
