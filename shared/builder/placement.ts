import type { BlockDefinition } from '../types/builder'
import { parseBuilderDocumentKey } from '../utils/builderEditor'
import { groupAccepts } from '../utils/sectionGroups'
import { layoutAccepts } from '../utils/staticLayoutRoutes'

/** The section group the theme document is: a block offered to the theme names it in `groups`. */
export const BUILDER_THEME_GROUP = 'theme'

/**
 * Whether a section of `definition` may sit at the top of the document
 * `documentKey`, as Django decides it on save (`src/builder/validation.py:
 * _placement_allowed`): a block restricted to groups lives only in those
 * groups, which may take a page's sections too (`groupAccepts`), and the theme is the group `theme`; a block restricted to
 * templates lives only in those (a page the store made is the template
 * `page`); a block that names neither goes in any template or page, but for a
 * page that takes only the sections it lists (`layoutAccepts`, the catalogue's
 * `templateAccepts`). A page's
 * anchor goes on that page under either of its keys (`template:contact`, `page:contact`).
 *
 * The editor's add-section library asks it to offer only what a save would
 * take. Django stays the judge: this only filters what is offered.
 * `test/fixtures/builder/placement-cases.json` holds the cases both sides are
 * tested against, so the two cannot drift apart unnoticed.
 */
export function builderPlacementAllowed(definition: Pick<BlockDefinition, 'type' | 'groups' | 'templates'> & { anchorOf?: readonly string[] }, documentKey: string): boolean {
  const { kind, name } = parseBuilderDocumentKey(documentKey)
  if (kind === 'theme') return definition.groups?.includes(BUILDER_THEME_GROUP) ?? false
  if (kind === 'group') return name !== undefined && (definition.groups?.includes(name) || groupAccepts(name).includes(definition.type))
  if (name !== undefined && definition.anchorOf?.includes(name)) return true
  if (name !== undefined && layoutAccepts(name)?.includes(definition.type) === false) return false
  const template = kind === 'page' ? 'page' : name
  if (definition.templates !== undefined) return template !== undefined && definition.templates.includes(template)
  return definition.groups === undefined
}
