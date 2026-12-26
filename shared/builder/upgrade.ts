import { VERSIONED_BLOCK_TYPE_PATTERN } from '../constants/builder'
import type { BlockDefinition, BuilderNode, BuilderNodeBody } from '../types/builder'
import { runUpgradeSteps } from './upgradeSteps'

/** A node's `type` split into the block type and its version, or `undefined` for a malformed one. */
export function parseVersionedType(type: string): { type: string, version: number } | undefined {
  const match = VERSIONED_BLOCK_TYPE_PATTERN.exec(type)
  return match ? { type: match[1]!, version: Number(match[2]) } : undefined
}

export function formatVersionedType(type: string, version: number): string {
  return `${type}@${version}`
}

export type BlockUpgradeFailure
  = | 'malformed_type' // not `<type>@<version>`
    | 'type_mismatch' // names another block
    | 'newer_version' // written by a newer build than this one
    | 'no_upgrade_path' // an older version no step reaches

export class BlockUpgradeError extends Error {
  constructor(readonly code: BlockUpgradeFailure, message: string) {
    super(message)
    this.name = 'BlockUpgradeError'
  }
}

/**
 * Brings a node written for an older version of its block up to the
 * current one by running the steps of `definition.upgrade[n]` for each version
 * from the node's own up to the one before the current. `id` is the node's own,
 * from which a step derives its static parts' ids. Pure: the node is
 * never touched, and one already current is returned as it is.
 *
 * Throws `BlockUpgradeError` for a node it cannot bring up: the callers
 * (`parseDocument` on the server, the editor on load) decide what that
 * means for the page.
 */
export function upgradeNode(
  node: BuilderNode,
  definition: Pick<BlockDefinition, 'type' | 'version' | 'upgrade'>,
  id: string,
): BuilderNode {
  const written = parseVersionedType(node.type)
  if (!written) {
    throw new BlockUpgradeError('malformed_type', `"${node.type}" is not <type>@<version>`)
  }
  if (written.type !== definition.type) {
    throw new BlockUpgradeError('type_mismatch', `"${node.type}" is not a ${definition.type}`)
  }
  if (written.version > definition.version) {
    throw new BlockUpgradeError('newer_version', `${node.type} is newer than ${formatVersionedType(definition.type, definition.version)}`)
  }
  if (written.version === definition.version) {
    return node
  }

  const { type: _, ...copy } = structuredClone(node)
  let body: BuilderNodeBody = copy
  for (let from = written.version; from < definition.version; from++) {
    const steps = definition.upgrade?.[from]
    if (!steps) {
      throw new BlockUpgradeError('no_upgrade_path', `no upgrade from ${formatVersionedType(definition.type, from)}`)
    }
    body = runUpgradeSteps(body, steps, id)
  }
  return { type: formatVersionedType(definition.type, definition.version), ...body }
}
