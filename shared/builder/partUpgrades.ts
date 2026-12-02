import type { BlockUpgrade, BuilderNode } from '../types/builder'
import { staticChildId } from './staticParts'

/** A static part an upgrade makes: its block, and which of the node's settings each of its own settings takes. */
export interface UpgradePart {
  /** `<type>@<version>`: the part's block at the version current when the step was written; a later version of it upgrades the part as any node. */
  type: string
  /** By the part's setting, the node's setting it takes. */
  settings: Readonly<Record<string, string>>
}

/**
 * The step that gives a node its static parts (`BlockConfig.static`): each
 * part is made under its derived id (`staticChildId`) from the node's settings
 * it names, which leave the node. A setting the node does not hold is left out
 * of the part. A language's translations follow the settings they translate
 * (`upgradeNodeTranslations`). Django's port: `block_upgrades.py`.
 */
export function upgradeIntoParts(parts: Readonly<Record<string, UpgradePart>>): BlockUpgrade {
  const moved = new Set(Object.values(parts).flatMap(part => Object.values(part.settings)))
  return ({ settings, blocks, blockOrder, ...body }, { id }) => {
    const made = Object.entries(parts).map(([slot, part]): [string, BuilderNode] => [
      staticChildId(id, slot),
      {
        type: part.type,
        settings: Object.fromEntries(Object.entries(part.settings).flatMap(([to, from]) => (from in settings ? [[to, settings[from]]] : []))),
      },
    ])
    return {
      ...body,
      settings: Object.fromEntries(Object.entries(settings).filter(([name]) => !moved.has(name))),
      blocks: { ...blocks, ...Object.fromEntries(made) },
      blockOrder: [...(blockOrder ?? []), ...made.map(([partId]) => partId)],
    }
  }
}
