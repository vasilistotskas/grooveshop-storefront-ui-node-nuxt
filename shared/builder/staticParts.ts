import type { BlockDefinition } from '../types/builder'

/**
 * The id of the static part in `slot` of the node `parentId`. Derived, never
 * chosen: an upgrade that makes the part, the editor and Django
 * (`storefront.static_child_id`) all reach the same id, so its translations
 * stay keyed to it and an upgrade on read draws the same markup on the server
 * and in the browser.
 */
export function staticChildId(parentId: string, slot: string): string {
  return `${parentId}-${slot}`
}

/** The slot of `parent` whose static part `childId` is, or `undefined` for a child the merchant added. */
export function staticSlotOf(parent: Pick<BlockDefinition, 'static'>, parentId: string, childId: string): string | undefined {
  return Object.keys(parent.static).find(slot => staticChildId(parentId, slot) === childId)
}
