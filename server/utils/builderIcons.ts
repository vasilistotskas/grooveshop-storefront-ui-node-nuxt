import { icons as lucide } from '@iconify-json/lucide'
import { BUILDER_ICONS, BUILDER_ICON_SET, BUILDER_ICON_SETS, builderIconOf } from '~~/shared/builder/icons'
import { mapLinkSettings, REMOVE_LINK } from '~~/shared/builder/linkSettings'
import { parseVersionedType } from '~~/shared/builder/upgrade'

/** An older name of an icon draws the icon that took its place; the set keeps the retired ones too, so no saved page loses its icon to an update. */
const ALIASES = lucide.aliases ?? {}

const PREFIX = `i-${BUILDER_ICON_SET}-`

/**
 * Every icon name a setting may hold, by set: the whole of the builder's own
 * (`BUILDER_ICON_SET`), read from the installed package, and of the others the
 * ones the stores use (`BUILDER_ICONS`). The catalogue's `iconSets`: the one
 * place that says whether a name exists, for the settings marked with
 * `BUILDER_ICON_FORMAT`.
 */
export const builderIconSets: Readonly<Record<string, readonly string[]>> = Object.fromEntries(BUILDER_ICON_SETS.map(set => [
  set,
  (set === BUILDER_ICON_SET
    ? [...Object.keys(lucide.icons), ...Object.keys(ALIASES)]
    : BUILDER_ICONS.flatMap(icon => icon.startsWith(`i-${set}-`) ? [icon.slice(`i-${set}-`.length)] : [])
  ).toSorted(),
]))

/** The drawing of an icon of the builder's own set, or `undefined` when the set has none of that name. */
function drawingOf(icon: string): IconDrawing | undefined {
  const name = icon.slice(PREFIX.length)
  const drawn = Object.hasOwn(ALIASES, name) ? ALIASES[name]!.parent : name
  if (!icon.startsWith(PREFIX) || !Object.hasOwn(lucide.icons, drawn)) return undefined
  const { width, height } = lucide
  const { body } = lucide.icons[drawn]!
  return { body, width: width!, height: height! }
}

/**
 * A parsed document's icons made ready to draw. `drawings` holds the ones its
 * page brings along: every icon but `BUILDER_ICONS`, which the app has
 * (`keepIconDrawings` says how the page uses them). A name no set has is taken
 * out of its node, with a warning, so the section draws as one without an icon
 * and no browser asks for a drawing that does not exist.
 */
export function resolveIcons(
  document: BuilderDocument,
  registry: ReadonlyMap<string, BlockDefinition>,
): { document: BuilderDocument, drawings: IconDrawings } {
  const drawings: IconDrawings = {}
  const drawable = (icon: unknown, pointer: string, id: string): unknown => {
    if (typeof icon !== 'string' || builderIconOf(icon)) return icon
    const drawing = drawingOf(icon)
    if (!drawing) {
      log.warn({ tag: 'builder', message: 'unknown icon', node: id, setting: pointer, icon })
      return REMOVE_LINK
    }
    drawings[`${BUILDER_ICON_SET}:${icon.slice(PREFIX.length)}`] = drawing
    return icon
  }
  const mapNodes = (nodes: Readonly<Record<string, BuilderNode>>): Record<string, BuilderNode> =>
    Object.fromEntries(Object.entries(nodes).map(([id, node]) => {
      if (node.disabled) return [id, node]
      const icons = registry.get(parseVersionedType(node.type)?.type ?? '')?.icons ?? []
      return [id, {
        ...node,
        settings: mapLinkSettings(node.settings, icons, (icon, pointer) => drawable(icon, pointer, id)),
        ...(node.blocks && { blocks: mapNodes(node.blocks) }),
      }]
    }))
  return { document: { ...document, sections: mapNodes(document.sections) }, drawings }
}
