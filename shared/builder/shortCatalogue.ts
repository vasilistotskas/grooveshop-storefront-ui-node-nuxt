import type { BlockCatalogue } from '../types/builder'

type Schema = Record<string, unknown>
type CatalogueBlock = BlockCatalogue['blocks'][number]

/**
 * The catalogue as the endpoint serves it: the same blocks, with what repeats
 * written once, for the readers that hold it and the AI tools that read it.
 * Django (`builder.storefront.parse_catalogue`) and the agent gateway write it
 * out in full as they read it, and refuse a name that stands for nothing.
 */
export type ShortCatalogue = Omit<BlockCatalogue, 'blocks'> & {
  /** Shapes several settings share, by name: `{ "$ref": "#/$defs/<name>" }` in a block's `schema` stands for one. */
  $defs: Record<string, Schema>
  /** Lists of block types by name: `@<name>` in a block's `children.allowed` stands for all of them. */
  childGroups: Record<string, readonly string[]>
  blocks: CatalogueBlock[]
}

/** A shape is worth a name from this length on, used this often. */
const MIN_SHARED_LENGTH = 120
const MIN_SHARED_USES = 3

const isSchema = (value: unknown): value is Schema => typeof value === 'object' && value !== null && !Array.isArray(value)

/** `schema` with every schema directly inside it passed through `change`: the places JSON Schema puts one, so a setting called `items` is never taken for a keyword. */
function mapInner(schema: Schema, change: (inner: Schema) => Schema): Schema {
  const next: Schema = { ...schema }
  for (const key of ['items', 'additionalProperties', 'propertyNames'] as const) {
    if (isSchema(schema[key])) next[key] = change(schema[key])
  }
  for (const key of ['anyOf', 'oneOf', 'allOf'] as const) {
    if (Array.isArray(schema[key])) next[key] = schema[key].map(inner => isSchema(inner) ? change(inner) : inner)
  }
  if (isSchema(schema.properties)) {
    next.properties = Object.fromEntries(Object.entries(schema.properties).map(([name, inner]) => [name, isSchema(inner) ? change(inner) : inner]))
  }
  return next
}

/** FNV-1a, 32 bits, as 8 hex digits: a shape's name follows from what it says, so it stays while the shape does. */
function shapeName(text: string): string {
  let hash = 0x811C9DC5
  for (let at = 0; at < text.length; at++) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193) >>> 0
  return `s${hash.toString(16).padStart(8, '0')}`
}

/** The schemas inside `blocks`' own that repeat, outermost first, by their text. */
function sharedShapes(blocks: readonly CatalogueBlock[]): Set<string> {
  const counted = (among: ReadonlySet<string> | undefined) => {
    const uses = new Map<string, number>()
    const visit = (schema: Schema): Schema => {
      const text = JSON.stringify(schema)
      if (text.length >= MIN_SHARED_LENGTH && (among === undefined || among.has(text))) {
        uses.set(text, (uses.get(text) ?? 0) + 1)
        // What a shared shape holds is written with it, so it is no use of its own.
        if (among !== undefined) return schema
      }
      return mapInner(schema, visit)
    }
    for (const block of blocks) mapInner(block.schema, visit)
    return new Set([...uses].filter(([, count]) => count >= MIN_SHARED_USES).map(([text]) => text))
  }
  let shapes = counted(undefined)
  for (let before = -1; before !== shapes.size;) {
    before = shapes.size
    shapes = counted(shapes)
  }
  return shapes
}

/**
 * The catalogue in its short form. `groups` names the lists of types a
 * container takes whole. The hash stays the catalogue's own: it says what the
 * blocks are, not how they are written.
 */
export function shortCatalogue(catalogue: BlockCatalogue, groups: Readonly<Record<string, readonly string[]>>): ShortCatalogue {
  const shapes = sharedShapes(catalogue.blocks)
  const $defs: Record<string, Schema> = {}
  const shorten = (schema: Schema): Schema => {
    const text = JSON.stringify(schema)
    if (!shapes.has(text)) return mapInner(schema, shorten)
    const name = shapeName(text)
    if ($defs[name] && JSON.stringify($defs[name]) !== text) throw new Error(`Two shapes of the catalogue have the name ${name}`)
    $defs[name] = schema
    return { $ref: `#/$defs/${name}` }
  }
  const empty = Object.keys(groups).filter(name => groups[name]!.length === 0)
  if (empty.length > 0) throw new Error(`A group of block types holds none: ${empty.join(', ')}`)
  const childGroups: Record<string, readonly string[]> = {}
  const named = (allowed: readonly string[]) => Object.entries(groups).reduce<string[]>((list, [name, members]) => {
    if (!members.every(type => list.includes(type))) return list
    childGroups[name] = members.toSorted()
    return [`@${name}`, ...list.filter(type => !members.includes(type))]
  }, [...allowed])
  const blocks = catalogue.blocks.map(block => ({
    ...block,
    schema: mapInner(block.schema, shorten),
    children: { ...block.children, allowed: named(block.children.allowed) },
  }))
  return { ...catalogue, $defs: Object.fromEntries(Object.entries($defs).sort(([a], [b]) => a < b ? -1 : 1)), childGroups, blocks }
}
