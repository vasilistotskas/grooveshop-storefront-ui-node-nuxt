import type { BlockDefinition, BuilderDocument, PublishedTargets } from '../types/builder'
import type { NavigationItems, NavigationSlot, NavLink } from '../types/navigation'
import { contentPagePath, pagePath } from '../utils/entityPaths'
import { sectionProps } from './props'
import { parseVersionedType } from './upgrade'

const MENU_SLOTS: Record<string, NavigationSlot> = {
  header_menu: 'header',
  mobile_menu: 'mobile',
  footer_menu: 'footer',
}

/** The props `sectionProps` gives a nav link (its settings, already parsed against the block's schema). */
interface LinkProps {
  nodeId?: string
  label: string
  icon?: string
  page?: string
  contentPage?: string
  route?: string
  href?: string
}

interface ColumnProps {
  nodeId?: string
  label: string
  icon?: string
  showsMerchantIdentity?: boolean
  children?: LinkProps[]
}

/**
 * A link as the chrome renders it, or `undefined` when it must be hidden: a
 * link to a page or a content page that is not published is an advertised 404,
 * so it is left out exactly as Django's read-time omission left it out.
 * A page and a content page resolve through `pagePath` and `contentPagePath`.
 */
function visibleLink(link: LinkProps, targets: PublishedTargets): NavLink | undefined {
  const own = { ...(link.nodeId && { nodeId: link.nodeId }), ...(link.icon && { icon: link.icon }) }
  if (link.page !== undefined) {
    return targets.pages.has(link.page) ? { label: link.label, to: pagePath(link.page), ...own } : undefined
  }
  if (link.contentPage !== undefined) {
    return targets.contentPages.has(link.contentPage)
      ? { label: link.label, to: contentPagePath(link.contentPage), ...own }
      : undefined
  }
  if (link.route !== undefined) return { label: link.label, to: link.route, ...own }
  if (link.href !== undefined) return { label: link.label, href: link.href, ...own }
  return undefined
}

/**
 * The menus of a parsed group document in the shape the chrome reads
 * (`useNavigation`): `[{ label, to | href, icon? }]` for the header and the
 * mobile menu, `[{ label, showsMerchantIdentity?, children }]` for the
 * footer, each with its node's id (`nodeId`, and `nodes` for the menus
 * themselves) for the editor's preview to pick. A hidden link is dropped, and
 * a footer column left with no visible link goes with them: a bare heading is
 * noise. A disabled menu is not there.
 */
export function navigationItems(
  document: BuilderDocument,
  targets: PublishedTargets,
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
    if (slot === 'footer') {
      items.footer = (props.columns ?? []).flatMap((column) => {
        const children = (column.children ?? []).flatMap(link => visibleLink(link, targets) ?? [])
        return children.length > 0
          ? [{
              ...(column.nodeId && { nodeId: column.nodeId }),
              label: column.label,
              ...(column.icon && { icon: column.icon }),
              ...(column.showsMerchantIdentity && { showsMerchantIdentity: true }),
              children,
            }]
          : []
      })
    }
    else {
      items[slot] = (props.links ?? []).flatMap(link => visibleLink(link, targets) ?? [])
    }
  }
  return items
}
