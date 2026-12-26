import type { BlockDefinition, BuilderDocument } from '../types/builder'
import type { FooterSettings, HeaderSettings, NavigationItems, NavigationSlot, NavLink } from '../types/navigation'
import { hasVisibleWord } from '../utils/translations'
import { BUILDER_FIELD_PATTERNS } from './fields'
import { sectionProps } from './props'
import { parseVersionedType } from './upgrade'

const MENU_SLOTS: Record<string, NavigationSlot> = {
  header_menu: 'header',
  mobile_menu: 'mobile',
  footer_menu: 'footer',
}

/** The props `sectionProps` gives a nav link of a document whose links `resolveLinks` has answered: `to` is the address it stands for, or absent when the link leads nowhere. */
interface LinkProps {
  nodeId?: string
  label: string
  icon?: string
  to?: string
}

interface ColumnProps {
  nodeId?: string
  label: string
  showsMerchantIdentity?: boolean
  children?: LinkProps[]
}

/**
 * A link as the chrome renders it, or `undefined` when it must be hidden: one
 * `resolveLinks` took out (a page, a record or a feature the store no longer
 * has) is an advertised 404, and one whose label shows no word in this
 * language (`hasVisibleWord`) is a link nobody can read. An external address is
 * `href`, a path of the store `to`.
 */
function visibleLink({ nodeId, label, icon, to }: LinkProps): NavLink | undefined {
  if (to === undefined || !hasVisibleWord(label)) return undefined
  const target = BUILDER_FIELD_PATTERNS.httpsUrl.test(to) ? { href: to } : { to }
  return { ...(nodeId && { nodeId }), label, ...target, ...(icon && { icon }) }
}

/**
 * The menus of a parsed group document whose links `resolveLinks` has
 * answered, in the shape the chrome reads (`useNavigation`): `[{ label, to |
 * href, icon? }]` for the header and the mobile menu, `[{ label,
 * showsMerchantIdentity?, children }]` for the footer, each with its node's id
 * (`nodeId`, and `nodes` for the menus themselves) for the editor's preview to
 * pick. A hidden link is dropped, and a footer column left with no visible
 * link goes with them: a bare heading is noise. A disabled menu is not there.
 * What the store leaves out of its header and its footer, or chooses for them,
 * comes along (`headerSettings`, `footerSettings`).
 */
export function navigationItems(
  document: BuilderDocument,
  registry: ReadonlyMap<string, BlockDefinition>,
): NavigationItems {
  const items: NavigationItems = {}
  for (const id of document.order) {
    const node = document.sections[id]
    const slot = node && !node.disabled ? MENU_SLOTS[parseVersionedType(node.type)?.type ?? ''] : undefined
    if (!node || !slot) continue
    // Parsed props: the blocks' own schemas have already vouched for these shapes.
    const props = sectionProps(node, id, registry) as { links?: LinkProps[], columns?: ColumnProps[] }
    items.nodes = { ...items.nodes, [slot]: id }
    if (slot !== 'mobile' && Object.keys(node.settings).length > 0) items[`${slot}Settings`] = node.settings as HeaderSettings & FooterSettings
    if (slot === 'footer') {
      let drawn = 0
      items.footer = (props.columns ?? []).flatMap((column, place) => {
        const children = (column.children ?? []).flatMap(link => visibleLink(link) ?? [])
        return children.length > 0
          ? [{
              ...(column.nodeId && { nodeId: column.nodeId }),
              label: column.label,
              ...(column.showsMerchantIdentity && { showsMerchantIdentity: true }),
              ...(place !== drawn++ && { place }),
              children,
            }]
          : []
      })
    }
    else {
      items[slot] = (props.links ?? []).flatMap(link => visibleLink(link) ?? [])
    }
  }
  return items
}
