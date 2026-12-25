import { BUILDER_NODE_ID_MAX_LENGTH } from '../constants/builderNodeId'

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

/**
 * The sections of a page without the working part of any other page, which has
 * nothing to work on here (a product's box on a list) and is no part of this one,
 * and with its anchor (its working part) among them exactly
 * once, whatever the page was given: the first one the store placed, in its
 * place, and never a second; when there is none, one where the page has it
 * (`anchorOpensPage`: a product first, a form last).
 *
 * There is none when the store never built the page, saved it before the page
 * had an anchor, hid it, or when the sections could not be read; and when this
 * build does not know the version it was saved in, or the browser holds a
 * newer page than the server that answered. The rule lives here, in the page,
 * so that it covers every one of them. `template-cases.json` holds the cases,
 * which Django runs over its own copy of the rule.
 */
export function withPageAnchor(all: readonly BuilderSection[], anchor: string): BuilderSection[] {
  const sections = all.filter(({ componentType }) => componentType === anchor || !isPageAnchor(componentType))
  const placed = sections.findIndex(({ componentType }) => componentType === anchor)
  if (placed !== -1) return sections.filter(({ componentType }, index) => componentType !== anchor || index === placed)
  const added = { id: freeNodeId(anchor, new Set(sections.map(({ id }) => id))), componentType: anchor, props: {}, embeddedVideos: [] }
  return anchorOpensPage(anchor) ? [added, ...sections] : [...sections, added]
}
