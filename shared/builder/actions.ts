import { BUILDER_ACTION_FEATURES } from '../constants/builder'
import type { BlockDefinition, BuilderActionKind, BuilderDocument, BuilderNode, SettingsPointer } from '../types/builder'
import type { StoreFeatureName } from '../utils/storeFeature'
import { layoutRefusesActions } from '../utils/staticLayoutRoutes'
import { parsePointer } from './pointers'
import { parseVersionedType } from './upgrade'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isActionKind = (kind: unknown): kind is BuilderActionKind => typeof kind === 'string' && Object.hasOwn(BUILDER_ACTION_FEATURES, kind)

/** Whether a store with these features can offer the action. */
export const actionAvailable = (kind: BuilderActionKind, featureOn: (feature: StoreFeatureName) => boolean): boolean =>
  BUILDER_ACTION_FEATURES[kind].every(featureOn)

/** Whether a button of the page `name` may do it: any page but a template that refuses it (`refusesActions`, where a word that is no action does not compile). */
export function pageTakesAction(name: string | undefined, kind: BuilderActionKind): boolean {
  const refused: readonly BuilderActionKind[] = name === undefined ? [] : layoutRefusesActions(name)
  return !refused.includes(kind)
}

/** `settings` with the action at `segments` left without what it acts on, unless it is `offered`. */
function withoutTarget(settings: Record<string, unknown>, segments: readonly string[], offered: (kind: BuilderActionKind) => boolean): Record<string, unknown> {
  const [head, ...rest] = segments as [string, ...string[]]
  const value = settings[head]
  if (!isRecord(value)) return settings
  if (rest.length > 0) return { ...settings, [head]: withoutTarget(value, rest, offered) }
  return isActionKind(value.kind) && offered(value.kind) ? settings : { ...settings, [head]: { kind: value.kind } }
}

/**
 * The document with every action that is not `offered` left without its target:
 * one the store has a feature off for (`actionAvailable`), or one its page
 * refuses (`pageTakesAction`). It runs before the page's data is read: with nothing named there
 * is nothing to ask Django for, which refuses a switched-off feature's records.
 * The action itself stays, so its button draws nothing (`useButtonElement`)
 * instead of falling back to the link its section gives an empty one.
 */
export function withoutRefusedActions(
  document: BuilderDocument,
  registry: ReadonlyMap<string, BlockDefinition>,
  offered: (kind: BuilderActionKind) => boolean,
): BuilderDocument {
  const mapNode = (node: BuilderNode): BuilderNode => {
    const actions: readonly SettingsPointer[] = registry.get(parseVersionedType(node.type)?.type ?? '')?.actions ?? []
    return {
      ...node,
      settings: actions.reduce((settings, pointer) => withoutTarget(settings, parsePointer(pointer), offered), node.settings),
      ...(node.blocks && { blocks: Object.fromEntries(Object.entries(node.blocks).map(([id, child]) => [id, mapNode(child)])) }),
    }
  }
  return { ...document, sections: Object.fromEntries(Object.entries(document.sections).map(([id, node]) => [id, mapNode(node)])) }
}
