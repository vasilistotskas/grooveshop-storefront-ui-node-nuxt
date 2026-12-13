/**
 * The record picker's data: the records a link or a record setting may
 * point at, as Django's link search and labels name them
 * (`GET /api/builder/link-search`, `GET /api/builder/link-labels`).
 */

/** The kinds whose records are named by a key or slug; the others by a numeric id. */
const KEYED_KINDS: ReadonlySet<PickerRefKind> = new Set(['page', 'contentPage'])

/**
 * A record as a setting stores it, from a kind and an id as Django answers
 * them: a number for products, categories, posts, blog categories and
 * newsletter topics, a key or slug for pages and content pages. `undefined`
 * for an id of the wrong type, which no setting may hold.
 */
export function builderRecordRefOf(kind: PickerRefKind, id: number | string): BuilderRecordRef | undefined {
  if (KEYED_KINDS.has(kind)) return typeof id === 'string' && id !== '' ? { kind: kind as 'page' | 'contentPage', id } : undefined
  return typeof id === 'number' && Number.isInteger(id) && id > 0 ? { kind: kind as Exclude<PickerRefKind, 'page' | 'contentPage'>, id } : undefined
}

/** Whether a record is one a link may point at (`LINK_REF_KINDS`): a newsletter topic is not. */
export const isBuilderLinkRef = (ref: BuilderRecordRef): ref is BuilderLinkRef => (LINK_REF_KINDS as readonly string[]).includes(ref.kind)

/** A record's key among the picker's choices: `<kind>:<id>`. */
export const builderRecordKey = (ref: BuilderRecordRef): string => `${ref.kind}:${ref.id}`

/** The search results, grouped by kind in the order the answer gives them. */
export function builderRecordGroups(results: readonly LinkSearchResult[]): Array<{ kind: PickerRefKind, results: LinkSearchResult[] }> {
  const groups = new Map<PickerRefKind, LinkSearchResult[]>()
  for (const result of results) {
    const group = groups.get(result.kind)
    if (group) group.push(result)
    else groups.set(result.kind, [result])
  }
  return [...groups].map(([kind, grouped]) => ({ kind, results: grouped }))
}

/** What a picker asks the labels route about one record: `{ <kind>: '<id>' }`. */
export const builderRecordLabelsQuery = (ref: BuilderRecordRef): Partial<Record<PickerRefKind, string>> => ({ [ref.kind]: String(ref.id) })

/** A record's label in the labels answer, or `undefined` when the answer does not name it. */
export function builderRecordLabel(labels: LinkLabelsResponse | undefined, ref: BuilderRecordRef): LinkLabel | undefined {
  return labels?.[ref.kind]?.[String(ref.id)]
}
