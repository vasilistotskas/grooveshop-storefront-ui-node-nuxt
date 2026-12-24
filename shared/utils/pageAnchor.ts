/**
 * `id`, or the first of `id_2`, `id_3`, ... that `taken` does not hold: the id
 * of an anchor added to a page. Django names the one it stores the same way
 * (`with_anchor`, `src/builder/anchors.py`).
 */
export function freeNodeId(id: string, taken: ReadonlySet<string>): string {
  let free = id
  for (let count = 2; taken.has(free); count += 1) {
    const suffix = `_${count}`
    free = id.slice(0, BUILDER_NODE_ID_MAX_LENGTH - suffix.length) + suffix
  }
  return free
}

/** The document of a page with this anchor, as a store that saved none has it: the anchor alone (`withPageAnchor` draws the same). */
export function standardPageDocument({ type, version }: Pick<CatalogueBlock, 'type' | 'version'>): BuilderDocument {
  return { sections: { [type]: { type: `${type}@${version}`, settings: {} } }, order: [type] }
}

/**
 * The sections of a page with its anchor (its working part) among them exactly
 * once, whatever the page was given: the first one the store placed, in its
 * place, and never a second; at the end when there is none.
 *
 * There is none when the store never built the page, saved it before the page
 * had an anchor, hid it, or when the sections could not be read; and when this
 * build does not know the version it was saved in, or the browser holds a
 * newer page than the server that answered. The rule lives here, in the page,
 * so that it covers every one of them. `template-cases.json` holds the cases,
 * which Django runs over its own copy of the rule.
 */
export function withPageAnchor(sections: readonly BuilderSection[], anchor: string): BuilderSection[] {
  const placed = sections.findIndex(({ componentType }) => componentType === anchor)
  return placed === -1
    ? [...sections, { id: freeNodeId(anchor, new Set(sections.map(({ id }) => id))), componentType: anchor, props: {}, embeddedVideos: [] }]
    : sections.filter(({ componentType }, index) => componentType !== anchor || index === placed)
}
