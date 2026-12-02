import * as z from 'zod'

import { BUILDER_DOCUMENT_NODE_ID, BUILDER_MAX_NODE_DEPTH, BUILDER_NODE_ID_PATTERN } from '../constants/builder'
import type {
  BlockDefinition,
  BlockKind,
  BuilderDocument,
  BuilderDocumentKind,
  BuilderNode,
  BuilderNodeSkip,
  BuilderNodeSkipReason,
  DocumentRoot,
} from '../types/builder'
import { BUILDER_DOCUMENT_ROOTS } from './documentRoots'
import { staticSlotOf } from './staticParts'
import { BlockUpgradeError, parseVersionedType, upgradeNode } from './upgrade'
import type { StoreFeatureName } from '../utils/storeFeature'

const zDocumentShell = z.object({
  settings: z.unknown().optional(),
  sections: z.record(z.string(), z.unknown()),
  order: z.array(z.string()),
})

const zNodeShell = z.object({
  type: z.string(),
  disabled: z.boolean().optional(),
  settings: z.record(z.string(), z.unknown()),
  blocks: z.record(z.string(), z.unknown()).optional(),
  blockOrder: z.array(z.string()).optional(),
})

function skip(context: ParseContext, path: string, reason: BuilderNodeSkipReason, detail?: string): undefined {
  context.onSkip?.({ path, reason, ...(detail && { detail }) })
}

interface ParseContext {
  registry: ReadonlyMap<string, BlockDefinition>
  /** Whether a store feature a block needs (`feature`) is on: a block whose feature is off is left out. */
  featureOn: (feature: StoreFeatureName) => boolean
  /** Told about every node left out; the caller decides where that goes (a log line on the server). */
  onSkip?: (skip: BuilderNodeSkip) => void
}

/**
 * Whether a child of `type` may sit under `parent` as `childId`: a static
 * part holds its slot's block, any other child is one the parent allows.
 */
function fitsParent(parent: { id: string, definition: BlockDefinition }, childId: string, type: string): boolean {
  const slot = staticSlotOf(parent.definition, parent.id, childId)
  return slot === undefined ? parent.definition.children.allowed.includes(type) : parent.definition.static[slot] === type
}

/**
 * One node and, below it, its children; `undefined` (reported) when
 * the node cannot be used. `depth` is the node's level (a section is 1) and
 * `depthLimit` the deepest level its ancestors allow.
 */
function parseNode(
  context: ParseContext,
  raw: unknown,
  id: string,
  path: string,
  position: { depth: number, depthLimit: number, kind: BlockKind, parent?: { id: string, definition: BlockDefinition } },
): BuilderNode | undefined {
  if (!BUILDER_NODE_ID_PATTERN.test(id)) return skip(context, path, 'invalid_id')
  const shell = zNodeShell.safeParse(raw)
  if (!shell.success) return skip(context, path, 'invalid_node', z.prettifyError(shell.error))

  const written = parseVersionedType(shell.data.type)
  if (!written) return skip(context, path, 'malformed_type', shell.data.type)
  const definition = context.registry.get(written.type)
  if (!definition) return skip(context, path, 'unknown_type', shell.data.type)
  if (!definition.kinds.includes(position.kind)) return skip(context, path, 'wrong_kind', `${written.type} is not a ${position.kind}`)
  if (position.parent && !fitsParent(position.parent, id, written.type)) return skip(context, path, 'not_allowed', written.type)
  if (definition.feature && !context.featureOn(definition.feature)) return skip(context, path, 'feature_disabled', definition.feature)

  let upgraded: BuilderNode
  try {
    upgraded = upgradeNode(shell.data as BuilderNode, definition, id)
  }
  catch (error) {
    return error instanceof BlockUpgradeError
      ? skip(context, path, error.code, error.message)
      : skip(context, path, 'upgrade_failed', error instanceof Error ? error.message : String(error))
  }

  const settings = definition.schema.safeParse(upgraded.settings)
  if (!settings.success) return skip(context, path, 'invalid_settings', z.prettifyError(settings.error))

  const depthLimit = Math.min(position.depthLimit, position.depth + (definition.children.maxDepth ?? BUILDER_MAX_NODE_DEPTH))
  const blocks: Record<string, BuilderNode> = {}
  // Kept as a list: an object's keys come back with integer-like ids first.
  const blockOrder: string[] = []
  for (const childId of new Set(upgraded.blockOrder ?? [])) {
    const childPath = `${path}/${childId}`
    if (position.depth >= depthLimit) {
      skip(context, childPath, 'not_allowed', `nesting stops at level ${depthLimit}`)
      continue
    }
    const child = parseNode(context, upgraded.blocks?.[childId], childId, childPath, {
      depth: position.depth + 1,
      depthLimit,
      kind: 'block',
      parent: { id, definition },
    })
    if (child) {
      blocks[childId] = child
      blockOrder.push(childId)
    }
  }

  return {
    type: upgraded.type,
    ...(upgraded.disabled && { disabled: true }),
    settings: settings.data,
    ...(blockOrder.length > 0 && { blocks, blockOrder }),
  }
}

/**
 * A stored document made safe to render: every node brought to its
 * block's current version (`upgradeNode`), checked against the block's
 * schema, and rebuilt from the parse, so a key the schema does not know
 * never reaches a component. The one producer of document data: the
 * server runs it on a published page ahead of the cache, which keeps Zod
 * out of the public pages, and the editor on a working copy.
 *
 * A node that cannot be used is left out, with its children, and reported
 * to `onSkip`: an unknown or newer type, a type that may not sit there,
 * settings that fail their schema, an upgrade that cannot run. One bad node
 * never takes the page down. A document that is not a document at all
 * comes back empty. `kind` says what the document may carry at its root
 * (`BUILDER_DOCUMENT_ROOTS`). Only what `order` and each node's
 * `blockOrder` name is kept, in that order. `registry` is the blocks of the
 * build: the server's `builderBlocks`, the editor's `builderEditorBlocks`.
 */
export function parseDocument(
  raw: unknown,
  kind: BuilderDocumentKind,
  registry: ReadonlyMap<string, BlockDefinition>,
  { featureOn, onSkip }: { featureOn: (feature: StoreFeatureName) => boolean, onSkip?: (skip: BuilderNodeSkip) => void },
): BuilderDocument {
  const context: ParseContext = { registry, featureOn, onSkip }
  const shell = zDocumentShell.safeParse(raw)
  if (!shell.success) {
    skip(context, '', 'invalid_node', z.prettifyError(shell.error))
    return { sections: {}, order: [] }
  }
  const sections: Record<string, BuilderNode> = {}
  const order: string[] = []
  for (const id of new Set(shell.data.order)) {
    const section = parseNode(context, shell.data.sections[id], id, id, {
      depth: 1,
      depthLimit: BUILDER_MAX_NODE_DEPTH,
      kind: 'section',
    })
    if (section) {
      sections[id] = section
      order.push(id)
    }
  }
  const settings = parseRootSettings(context, shell.data.settings, BUILDER_DOCUMENT_ROOTS[kind])
  return { ...(settings && { settings }), sections, order }
}

/**
 * A document's own settings (a page's SEO) against what its kind carries.
 * A kind with none drops them, and settings that fail the schema are left
 * out, each reported: the page still renders.
 */
function parseRootSettings(context: ParseContext, raw: unknown, root: DocumentRoot | undefined): Record<string, unknown> | undefined {
  if (raw === undefined) return undefined
  if (!root) return skip(context, BUILDER_DOCUMENT_NODE_ID, 'invalid_settings', 'the document kind has no settings')
  const parsed = root.schema.safeParse(raw)
  return parsed.success ? parsed.data : skip(context, BUILDER_DOCUMENT_NODE_ID, 'invalid_settings', z.prettifyError(parsed.error))
}
