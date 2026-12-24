/**
 * The sections of a page with its anchor (its working part) among them exactly
 * once, whatever the page was given: the first one the store placed, in its
 * place, and never a second; at the end when there is none.
 *
 * There is none when the store never built the page, saved it before the page
 * had an anchor, hid it, or when the sections could not be read; and when this
 * build does not know the version it was saved in, or the browser holds a
 * newer page than the server that answered. The rule lives here, in the page,
 * so that it covers every one of them.
 */
export function withPageAnchor(sections: readonly BuilderSection[], anchor: string): BuilderSection[] {
  const placed = sections.findIndex(({ componentType }) => componentType === anchor)
  return placed === -1
    ? [...sections, { id: anchor, componentType: anchor, props: {}, embeddedVideos: [] }]
    : sections.filter(({ componentType }, index) => componentType !== anchor || index === placed)
}
