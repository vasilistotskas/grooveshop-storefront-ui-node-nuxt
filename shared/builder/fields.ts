import * as z from 'zod'

import { ACTION_SCHEMA_MARKER, BUILDER_ACTION_TARGETS, BUILDER_NODE_ID_PATTERN, DATA_LIMITS, DATA_RECORD_KINDS, DATA_SCHEMA_MARKER, LINK_ROUTES, LINK_SCHEMA_MARKER, NODE_SCHEMA_MARKER, SECTION_COLOR_SCHEMES } from '../constants/builder'
import { BUILDER_WINDOW_TYPES } from '../constants/builderWindows'
import type { BuilderActionKind, DataDeclaration, DataMissing, DataRecordKind, DataSource } from '../types/builder'
import { isDataRecordKind } from './data'
import { DATA_DESCRIPTORS } from './dataSources'
import { BUILDER_ICON_FORMAT, BUILDER_ICON_PATTERN } from './icons'
import { recordId } from './recordId'

/**
 * The setting shapes the builder's blocks share: a length, a link
 * (see `link`), a `#rrggbb` colour, a surface from a fixed
 * list. A block takes them from here, so one rule has one definition.
 *
 * No `.default()` anywhere: a block's parse returns what was stored and
 * nothing more, so the section component fills its own defaults.
 */
const text = (max: number) => z.string().max(max)

/**
 * The patterns of the shared text formats. Exported so the editor can tell
 * which control a setting needs from its JSON Schema `pattern`, which is
 * exactly one of these, rather than guess from a setting's name.
 */
export const BUILDER_FIELD_PATTERNS = {
  httpsUrl: /^https:\/\//,
  // Two digits each, as Django compares them and as the browser's own fields write them.
  date: /^[0-9]{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])$/,
  time: /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/,
  hexColor: /^#[0-9a-fA-F]{6}$/,
} as const

const httpsUrl = () => z.string().max(1000).regex(BUILDER_FIELD_PATTERNS.httpsUrl)

/**
 * A link names WHERE it goes and never a typed internal path, so it cannot go
 * stale: an external `https://` URL, one of the fixed routes that point at no
 * record, or a record (resolved to its current address when a page is read).
 * The marker lets `defineBlock` list every link setting of a block, so Django
 * checks and indexes the records they name (`linkRefs`).
 */
const link = () => z.union([
  z.strictObject({ href: httpsUrl() }),
  z.strictObject({ route: z.enum(LINK_ROUTES) }),
  z.strictObject({
    ref: z.discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('product'), id: recordId() }),
      z.strictObject({ kind: z.literal('category'), id: recordId() }),
      z.strictObject({ kind: z.literal('blogCategory'), id: recordId() }),
      z.strictObject({ kind: z.literal('blogPost'), id: recordId() }),
      z.strictObject({ kind: z.literal('page'), id: z.string().min(1).max(64) }),
      z.strictObject({ kind: z.literal('contentPage'), id: z.string().min(1).max(64).regex(/^[-a-zA-Z0-9_]+$/) }),
    ]),
  }),
]).meta({ [LINK_SCHEMA_MARKER]: true })

/**
 * A setting that names ONE record by id (`ref`) and what the page does when
 * the record is gone: `hide` leaves the node that holds it out, `empty` hands
 * its component a `missing` status to draw its own empty state. Only a kind the page
 * loads by id (`DATA_RECORD_KINDS`) can be named; a reference to any other
 * (a page, a content page, a topic) is a `refs` entry of the block, which
 * Django checks but the page never loads.
 * The marker lets `defineBlock` list every data setting of a block (`data`),
 * so Django checks the record exists and the storefront resolves it.
 */
function ref(kind: DataRecordKind, { onMissing }: { onMissing: DataMissing }) {
  if (!isDataRecordKind(kind)) {
    throw new Error(`builderField.ref: "${kind}" is not a kind the page loads (${DATA_RECORD_KINDS.join(', ')}); a block that needs another declares it in \`refs\``)
  }
  const declaration: DataDeclaration = { field: 'ref', kind, onMissing }
  return recordId().meta({ [DATA_SCHEMA_MARKER]: declaration })
}

/**
 * A setting that stores a DESCRIPTOR: what to list from `source` (`DATA_DESCRIPTORS`),
 * never the records, which the storefront resolves when the page is read.
 * `maxLimit` narrows how many records the list may return (at most the
 * source's cap); `onEmpty` is what the page does with a list that matches
 * nothing, as `ref`'s `onMissing`.
 */
function query(source: DataSource, { onEmpty, maxLimit = DATA_LIMITS.maxQueryLimit }: { onEmpty: DataMissing, maxLimit?: number }) {
  if (!Number.isInteger(maxLimit) || maxLimit < 1 || maxLimit > DATA_LIMITS.maxQueryLimit) {
    throw new Error(`builderField.query: maxLimit must be an integer from 1 to ${DATA_LIMITS.maxQueryLimit}`)
  }
  const declaration: DataDeclaration = { field: 'query', source, onEmpty, maxLimit }
  return DATA_DESCRIPTORS[source](maxLimit).meta({ [DATA_SCHEMA_MARKER]: declaration })
}

/** The id of another node of the same document, of one of `types`: Django checks it is there, and the page does without one that is not. */
const node = (types: readonly string[]) => z.string().regex(BUILDER_NODE_ID_PATTERN).meta({ [NODE_SCHEMA_MARKER]: [...types] })

/**
 * What a button does instead of following a link: a `kind` of a closed set and
 * the one thing it acts on (`BUILDER_ACTION_TARGETS`): a record of the store, or a window of the same page. A closed object, not a
 * union, so the walkers that list a block's data settings find
 * `/action/product` and Django checks and indexes the record. The rule that
 * each kind has its own target and no other is stated twice, for the parse and
 * in the catalogue, so Django refuses a save that breaks it: a target another
 * kind left behind would hold a reference nobody sees.
 *
 * A record that is gone draws no button and leaves the section alone, so its
 * reference is `empty`, never `hide`.
 */
function action() {
  const kinds = Object.keys(BUILDER_ACTION_TARGETS) as [BuilderActionKind, ...BuilderActionKind[]]
  const targets = [...new Set(Object.values(BUILDER_ACTION_TARGETS))]
  return z.strictObject({
    kind: z.enum(kinds),
    product: ref('product', { onMissing: 'empty' }).optional(),
    promotion: ref('promotion', { onMissing: 'empty' }).optional(),
    window: node(BUILDER_WINDOW_TYPES).optional(),
  })
    .refine(
      value => targets.every(target => (value[target] !== undefined) === (target === BUILDER_ACTION_TARGETS[value.kind])),
      { message: 'needs its own target and no other' },
    )
    .meta({
      [ACTION_SCHEMA_MARKER]: true,
      oneOf: kinds.map(kind => ({
        properties: {
          kind: { const: kind },
          ...Object.fromEntries(targets.filter(target => target !== BUILDER_ACTION_TARGETS[kind]).map(target => [target, false])),
        },
        required: [BUILDER_ACTION_TARGETS[kind]],
      })),
    })
}

/**
 * The settings a rail of products shares, the three bands of `products_*` over.
 * What it lists is its `products` (a rule or a hand-picked list), and the rule's
 * order is what makes two rails on one page different.
 */
function productRail(maxLimit: number) {
  return {
    surface: surface().optional(),
    colorScheme: z.enum(SECTION_COLOR_SCHEMES).optional(),
    heading: text(200).optional(),
    subheading: text(500).optional(),
    showAddToCart: z.boolean().optional(),
    products: query('product', { onEmpty: 'hide', maxLimit }),
  }
}

/** The settings of a band of blog posts: what it lists is its `posts`, a rule (a category, featured or not, how many) or a hand-picked list. */
function blogRail(maxLimit: number) {
  return {
    surface: surface().optional(),
    colorScheme: z.enum(SECTION_COLOR_SCHEMES).optional(),
    heading: text(200).optional(),
    subheading: text(500).optional(),
    posts: query('blogPost', { onEmpty: 'hide', maxLimit }),
  }
}

/**
 * The ground of a band whose component paints the raised one (`default`)
 * when it is left out, so the warm ground (`muted`) is the only choice. A
 * choice never holds what its section draws without it, the editor's
 * "Default" (`test/unit/server/utils/builderOptionalChoices.spec.ts`), so
 * each surface below is named by the look its band falls back to.
 */
function surface() {
  return z.enum(['muted'])
}

export const builderField = {
  ref,
  query,
  action,
  productRail,
  blogRail,
  text,
  /** Present and non-empty. */
  requiredText: (max: number) => z.string().min(1).max(max),
  integer: (min: number, max: number) => z.number().int().min(min).max(max),
  number: (min: number, max: number) => z.number().min(min).max(max),
  link,
  httpsUrl,
  /** An icon of the builder's sets, by name (`BUILDER_ICON_PATTERN`): the editor offers them in its icon picker. The description is for the AI tools, which read a block's schema and not the list of names. */
  icon: () => z.string().max(64).regex(BUILDER_ICON_PATTERN).meta({
    format: BUILDER_ICON_FORMAT,
    description: 'An icon of the Lucide set, written i-lucide-<name>, for example i-lucide-shield-check.',
  }),
  hexColor: () => z.string().regex(BUILDER_FIELD_PATTERNS.hexColor),
  /** A day, `YYYY-MM-DD`, and a time of the day, `HH:MM`. */
  date: () => z.string().regex(BUILDER_FIELD_PATTERNS.date),
  time: () => z.string().regex(BUILDER_FIELD_PATTERNS.time),
  /** An id of a record in the store: a positive integer. */
  id: recordId,
  surface,
  /** The ground of a band whose component paints the warm ground (`muted`) when it is left out: the raised one is the choice. */
  mutedSurface: () => z.enum(['default']),
  /** The ground of a band whose component draws it dark (ink) when it is left out: either page ground is the choice. */
  inkSurface: () => z.enum(['default', 'muted']),
  /** The ground of a band whose component draws it dark (`ink`) when it is left out: either page ground or the primary tint is the choice (`bandGroundClass`). */
  inkBandSurface: () => z.enum(['default', 'muted', 'primary']),
  /** The ground of a band whose component draws it on the primary tint when it is left out: either page ground or ink is the choice. */
  primaryBandSurface: () => z.enum(['default', 'muted', 'ink']),
  /** Either page ground, for a band that paints none of its own when it is left out. */
  groundSurface: () => z.enum(['default', 'muted']),
  /** The colour scheme a band is held in, light or dark in both of the page's modes (`SECTION_COLOR_SCHEMES`); empty, it follows the page. */
  colorScheme: () => z.enum(SECTION_COLOR_SCHEMES),
  boolean: () => z.boolean(),
  /** Text the sanitiser lets keep its markup: Django sanitises it on save and the storefront on render. */
  richText: (max: number) => z.string().max(max).meta({ contentMediaType: 'text/html' }),
}
