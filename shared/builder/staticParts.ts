import { BUILDER_NODE_ID_MAX_LENGTH } from '../constants/builder'
import type { BlockDefinition } from '../types/builder'

/** FNV-1a, 64 bits, over the id's characters (an id is ASCII: `BUILDER_NODE_ID_PATTERN`), as 16 hex digits. */
function fnv1a64(text: string): string {
  let hash = 0xCBF29CE484222325n
  for (const char of text) {
    hash ^= BigInt(char.charCodeAt(0))
    hash = (hash * 0x100000001B3n) & 0xFFFFFFFFFFFFFFFFn
  }
  return hash.toString(16).padStart(16, '0')
}

/**
 * The id of the static part in `slot` of the node `parentId`. Derived, never
 * chosen: an upgrade that makes the part, the editor and Django
 * (`storefront.static_child_id`) all reach the same id, so its translations
 * stay keyed to it and an upgrade on read draws the same markup on the server
 * and in the browser.
 *
 * `<parentId>-<slot>` while that fits a node id; a parent id too long for it
 * (any id up to 64 characters is valid) gives a 64-bit hash of itself in its
 * place, `<16 hex digits>-<slot>`, which always fits.
 */
export function staticChildId(parentId: string, slot: string): string {
  const plain = `${parentId}-${slot}`
  return plain.length <= BUILDER_NODE_ID_MAX_LENGTH ? plain : `${fnv1a64(parentId)}-${slot}`
}

/** The slot of `parent` whose static part `childId` is, or `undefined` for a child the merchant added. */
export function staticSlotOf(parent: Pick<BlockDefinition, 'static'>, parentId: string, childId: string): string | undefined {
  return Object.keys(parent.static).find(slot => staticChildId(parentId, slot) === childId)
}
