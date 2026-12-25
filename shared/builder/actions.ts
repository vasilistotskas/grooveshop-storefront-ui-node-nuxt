import { BUILDER_ACTION_FEATURES } from '../constants/builder'
import type { BlockDefinition, BuilderActionKind, BuilderDocument, BuilderNode, SettingsPointer } from '../types/builder'
import type { StoreFeatureName } from '../utils/storeFeature'
import { parsePointer } from './pointers'
import { parseVersionedType } from './upgrade'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isActionKind = (kind: unknown): kind is BuilderActionKind => typeof kind === 'string' && Object.hasOwn(BUILDER_ACTION_FEATURES, kind)

/** Whether a store with these features can offer the action. */
export const actionAvailable = (kind: BuilderActionKind, featureOn: (feature: StoreFeatureName) => boolean): boolean =>
  BUILDER_ACTION_FEATURES[kind].every(featureOn)

/** `settings` with the action at `segments` left without what it acts on, when the store cannot do it. */
function withoutTarget(settings: Record<string, unknown>, segments: readonly string[], featureOn: (feature: StoreFeatureName) => boolean): Record<string, unknown> {
  const [head, ...rest] = segments as [string, ...string[]]
  const value = settings[head]
  if (!isRecord(value)) return settings
  if (rest.length > 0) return { ...settings, [head]: withoutTarget(value, rest, featureOn) }
  return isActionKind(value.kind) && actionAvailable(value.kind, featureOn) ? settings : { ...settings, [head]: { kind: value.kind } }
}

/**
 * The document with every action the store has a feature off for left without
 * its target. It runs before the page's data is read: with nothing named there
 * is nothing to ask Django for, which refuses a switched-off feature's records.
 * The action itself stays, so its button draws nothing (`useButtonElement`)
 * instead of falling back to the link its section gives an empty one.
 */
export function withoutDisabledActions(
  document: BuilderDocument,
  registry: ReadonlyMap<string, BlockDefinition>,
  featureOn: (feature: StoreFeatureName) => boolean,
): BuilderDocument {
  const mapNode = (node: BuilderNode): BuilderNode => {
    const actions: readonly SettingsPointer[] = registry.get(parseVersionedType(node.type)?.type ?? '')?.actions ?? []
    return {
      ...node,
      settings: actions.reduce((settings, pointer) => withoutTarget(settings, parsePointer(pointer), featureOn), node.settings),
      ...(node.blocks && { blocks: Object.fromEntries(Object.entries(node.blocks).map(([id, child]) => [id, mapNode(child)])) }),
    }
  }
  return { ...document, sections: Object.fromEntries(Object.entries(document.sections).map(([id, node]) => [id, mapNode(node)])) }
}
