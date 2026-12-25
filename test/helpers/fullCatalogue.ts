import type { ShortCatalogue } from '../../shared/builder/shortCatalogue'
import type { BlockCatalogue } from '../../shared/types/builder'

type Schema = Record<string, unknown>

const REFERENCE = /^#\/\$defs\/(\w+)$/

/** The catalogue written out in full from its short form, by the rule Django and the agent gateway read it by: a name that stands for nothing is refused. */
export function fullCatalogue({ $defs, childGroups, ...short }: ShortCatalogue): BlockCatalogue {
  const inFull = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(inFull)
    if (typeof value !== 'object' || value === null) return value
    const { $ref } = value as Schema
    if ($ref === undefined) return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, inFull(inner)]))
    const shape = $defs[REFERENCE.exec(String($ref))?.[1] ?? '']
    if (!shape || Object.keys(value).length > 1) throw new Error(`Not a shape of the catalogue: ${JSON.stringify(value)}`)
    return shape
  }
  const members = (type: string) => {
    const types = type.startsWith('@') ? childGroups[type.slice(1)] : [type]
    if (!types) throw new Error(`Not a group of the catalogue: ${type}`)
    return types
  }
  return {
    ...short,
    blocks: short.blocks.map(block => ({ ...block, schema: inFull(block.schema) as Schema, children: { ...block.children, allowed: block.children.allowed.flatMap(members) } })),
  }
}
