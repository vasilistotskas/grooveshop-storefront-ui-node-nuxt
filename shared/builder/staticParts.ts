import { BUILDER_NODE_ID_MAX_LENGTH } from '../constants/builderNodeId'
import type { BlockDefinition } from '../types/builder'

/**
 * FNV-1a, 64 bits, over the id's characters (an id is ASCII:
 * `BUILDER_NODE_ID_PATTERN`), as 16 hex digits. Computed on four 16-bit
 * limbs, least significant first, so it needs no BigInt (part of the build
 * targets ES2019, where BigInt literals are not safe) and every intermediate
 * stays an exact integer.
 */
function fnv1a64(text: string): string {
  // The offset basis 0xcbf29ce484222325 and the prime 0x100000001b3 (= 0x1b3 + 0x100 << 32).
  let h = [0x2325, 0x8422, 0x9CE4, 0xCBF2]
  for (let i = 0; i < text.length; i++) {
    h[0]! ^= text.charCodeAt(i)
    const [a, b, c, d] = h as [number, number, number, number]
    const t0 = a * 0x1B3
    const t1 = b * 0x1B3 + Math.floor(t0 / 0x10000)
    const t2 = c * 0x1B3 + a * 0x100 + Math.floor(t1 / 0x10000)
    const t3 = d * 0x1B3 + b * 0x100 + Math.floor(t2 / 0x10000)
    h = [t0 % 0x10000, t1 % 0x10000, t2 % 0x10000, t3 % 0x10000]
  }
  return h.toReversed().map(limb => limb.toString(16).padStart(4, '0')).join('')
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
 * place, `<16 hex digits>_<slot>`, which always fits. The two forms never
 * meet: a plain id holds a `-` and a hashed one none (neither the hex digits
 * nor a slot holds one), so a parent whose id is a hash's 16 digits cannot
 * name another parent's part.
 */
export function staticChildId(parentId: string, slot: string): string {
  const plain = `${parentId}-${slot}`
  return plain.length <= BUILDER_NODE_ID_MAX_LENGTH ? plain : `${fnv1a64(parentId)}_${slot}`
}

/** The slot of the button of an element that opens at a press. */
export const TRIGGER_SLOT = 'trigger'

/** The slot of `parent` whose static part `childId` is, or `undefined` for a child the merchant added. */
export function staticSlotOf(parent: Pick<BlockDefinition, 'static'>, parentId: string, childId: string): string | undefined {
  return Object.keys(parent.static).find(slot => staticChildId(parentId, slot) === childId)
}
