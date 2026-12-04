import type { BlockUpgrade, BuilderNode, SettingsPointer } from '../types/builder'
import { staticChildId } from './staticParts'

/** A static part an upgrade makes: its block, and which of the node's settings each of its own settings takes. */
export interface UpgradePart {
  /** `<type>@<version>`: the part's block at the version current when the step was written; a later version of it upgrades the part as any node. */
  type: string
  /** By the part's setting, the node's setting it takes, by pointer: `/ctaText`, or `/prompt/ctaText` inside an object setting. */
  settings: Readonly<Record<string, SettingsPointer>>
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The value at `path`, as `[value]`, or `[]` where the settings hold none. */
function held(settings: Readonly<Record<string, unknown>>, [key, ...rest]: readonly string[]): [unknown] | [] {
  if (key === undefined || !(key in settings)) return []
  const value = settings[key]
  if (rest.length === 0) return [value]
  return isRecord(value) ? held(value, rest) : []
}

/** `settings` without the key at `path`; an object setting keeps its other keys. */
function without(settings: Readonly<Record<string, unknown>>, [key, ...rest]: readonly string[]): Record<string, unknown> {
  if (key === undefined || !(key in settings)) return { ...settings }
  if (rest.length > 0) {
    const value = settings[key]
    return isRecord(value) ? { ...settings, [key]: without(value, rest) } : { ...settings }
  }
  const { [key]: _, ...kept } = settings
  return kept
}

const pathOf = (pointer: SettingsPointer) => pointer.slice(1).split('/')

/**
 * The step that gives a node its static parts (`BlockConfig.static`): each
 * part is made under its derived id (`staticChildId`) from the node's settings
 * it names, which leave the node. A setting the node does not hold is left out
 * of the part. A language's translations follow the settings they translate
 * (`upgradeNodeTranslations`). Django's port: `block_upgrades.py`.
 */
export function upgradeIntoParts(parts: Readonly<Record<string, UpgradePart>>): BlockUpgrade {
  const moved = Object.values(parts).flatMap(part => Object.values(part.settings))
  return ({ settings, blocks, blockOrder, ...body }, { id }) => {
    const made = Object.entries(parts).map(([slot, part]): [string, BuilderNode] => [
      staticChildId(id, slot),
      {
        type: part.type,
        settings: Object.fromEntries(Object.entries(part.settings).flatMap(([to, from]) => held(settings, pathOf(from)).map(value => [to, value]))),
      },
    ])
    return {
      ...body,
      settings: moved.reduce<Record<string, unknown>>((kept, pointer) => without(kept, pathOf(pointer)), settings),
      blocks: { ...blocks, ...Object.fromEntries(made) },
      blockOrder: [...(blockOrder ?? []), ...made.map(([partId]) => partId)],
    }
  }
}
