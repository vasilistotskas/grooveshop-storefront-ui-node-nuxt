import type { LINK_ROUTES } from '../constants/builder'
import { LEGAL_ROUTE_SLUGS } from './legalPages'
import type { LegalRouteName } from './legalPages'

/** A link of the standard footer: its words' key in the locale files, and the route it leads to or the legal text of the store. */
type StandardFooterLink = { label: string } & ({ route: Exclude<(typeof LINK_ROUTES)[number], '/'> } | { legal: LegalRouteName })

export interface StandardFooterColumn {
  label: string
  links: readonly StandardFooterLink[]
}

/** The legal texts every store has, which every footer links whatever its menu holds (`useLegalLinks`). */
export const FOOTER_LEGAL_LINKS = [
  { label: 'footer.term_of_use', legal: 'terms-of-use' },
  { label: 'footer.privacy_policy', legal: 'privacy-policy' },
  { label: 'footer.cookies_policy', legal: 'cookies-policy' },
] as const satisfies readonly StandardFooterLink[]

/**
 * The columns of a footer nobody set, by design: only pages every store has,
 * or has with a feature on (`FEATURE_GATED_ROUTES` hides the others). A page
 * a store has to publish first (`/about`) is in its own menu, never here: the
 * footer of every other store would link a 404.
 *
 * The pages draw them (`useStandardFooter`), and the editor opens a footer
 * nobody saved with them (`builderStandardFooter`), so what a merchant finds
 * there is what the store shows.
 */
const STANDARD_FOOTERS: { default: readonly StandardFooterColumn[] } & Readonly<Record<string, readonly StandardFooterColumn[]>> = {
  default: [
    {
      label: 'footer.shop',
      links: [
        { label: 'footer.all_products', route: '/products' },
        { label: 'offers', route: '/offers' },
        { label: 'gift_cards', route: '/gift-cards' },
        { label: 'footer.rewards_programme', route: '/loyalty-program' },
      ],
    },
    {
      label: 'footer.help',
      links: [
        { label: 'footer.contact.us', route: '/contact' },
        { label: 'footer.leave_feedback', route: '/feedback' },
      ],
    },
    { label: 'footer.company_legal', links: [{ label: 'blog', route: '/blog' }, ...FOOTER_LEGAL_LINKS] },
  ],
  webside: [
    { label: 'footer.terms_conditions', links: FOOTER_LEGAL_LINKS },
    {
      label: 'footer.help_center',
      links: [
        { label: 'footer.contact.us', route: '/contact' },
        { label: 'footer.feedback', route: '/feedback' },
        { label: 'gift_cards', route: '/gift-cards' },
      ],
    },
  ],
}

/** The standard footer's columns in the design `design` (a tenant schema). */
export function standardFooterColumns(design?: string | null): readonly StandardFooterColumn[] {
  return (design && STANDARD_FOOTERS[design]) || STANDARD_FOOTERS.default
}

/** The path a link of the standard footer leads to, without a locale prefix. */
export const standardFooterPath = (link: StandardFooterLink): string => 'route' in link ? link.route : `/${link.legal}`

/** The same link as a `nav_link` holds it: a route by name, a legal text as the store's own content page. */
export const standardFooterTarget = (link: StandardFooterLink) =>
  'route' in link ? { route: link.route } : { ref: { kind: 'contentPage' as const, id: LEGAL_ROUTE_SLUGS[link.legal] } }
