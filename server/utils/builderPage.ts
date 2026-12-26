import type { RequestEvent } from 'nuxt/server'

/**
 * A page document as Django resolved it for one language (a published
 * page, or the editor's working copy in its place), made safe to keep: every
 * node brought to its block's current version, validated and rebuilt
 * (`parseDocument`, an unusable node left out with a warning). What it holds
 * is the page's own content: data settings still stored as ids and
 * descriptors, links still stored as where they go. That is why it can be
 * cached for minutes (`readPublishedPage`): nothing in it goes stale when a
 * product is renamed or repriced.
 */
export function parseBuilderPage(featureOn: (feature: StoreFeatureName) => boolean, raw: unknown): BuilderDocument {
  return parseDocument(raw, 'page', builderBlocks, { featureOn, onSkip: logSkippedNode })
}

/** Whether a node is a form or holds one, at any depth. */
function holdsForm(node: BuilderNode): boolean {
  return parseVersionedType(node.type)?.type === 'form' || Object.values(node.blocks ?? {}).some(holdsForm)
}

/**
 * A parsed page made ready to render, as of now: the drawing of each icon the
 * app does not hold brought along (`resolveIcons`), its data settings read and
 * applied (`resolveBuilderData`: a product rail becomes the products it
 * lists, a missing record the status its component draws), its links answered
 * as the addresses they have now (`resolveLinks`), a button that opens a window
 * left without one that is not there (`withoutLostWindows`), each section as its block
 * type and its component's props (`sectionProps`).
 *
 * The published page and the editor's preview of it go through this one
 * function, so the preview draws what a release will. `keepHidden` is the
 * editor canvas, which keeps a node the page would leave out so the merchant
 * can see why it is empty; `staffHeaders`, the preview's, lets it show an
 * image nobody has published. `source` is the published document it is, which
 * a section with a form carries for the answer to name; the preview has none.
 */
export async function renderBuilderPage(
  event: RequestEvent,
  parsed: BuilderDocument,
  embeddedVideos: readonly EmbeddedVideo[],
  options: BuilderReadOptions & { source?: BuilderFormSource } = {},
): Promise<BuilderPage> {
  const { document: withIcons, drawings } = resolveIcons(parsed, builderBlocks)
  const { document: withData, readFailed } = await resolveBuilderData(event, withIcons, options)
  const document = withoutLostWindows(resolveLinks(withData, await readLinkTargets(event, collectLinkRefs(withData, builderBlocks)), builderBlocks), builderBlocks)
  return {
    ...(document.settings && { settings: document.settings }),
    ...(readFailed && { readFailed }),
    ...(Object.keys(drawings).length > 0 && { icons: drawings }),
    sections: document.order.map((id) => {
      const node = document.sections[id]!
      return { id, componentType: parseVersionedType(node.type)!.type, props: sectionProps(node, id, builderBlocks), embeddedVideos, ...(options.source && holdsForm(node) && { formSource: options.source }) }
    }),
  }
}

/** A page of Django, parsed and rendered in one go: the editor's preview and a share link, whose document is not cached. */
export async function builderPageOf(event: RequestEvent, resolved: { page: unknown, embeddedVideos: readonly EmbeddedVideo[] }, options: BuilderReadOptions = {}): Promise<BuilderPage> {
  return renderBuilderPage(event, parseBuilderPage(storeFeatureOf(event), resolved.page), resolved.embeddedVideos, options)
}

/**
 * The store's menus from its section group documents, by group name
 * (`header`, `mobile`, `footer`), as the links and columns `useNavigation`
 * reads (`navigationItems`). Their links are answered like a page's
 * (`resolveLinks`, one read of the targets for every group): a record gives
 * its current address, and a link to something gone or taken away by a
 * switched-off feature is hidden. Their icons are brought along as a page's
 * are (`resolveIcons`). The published menus and the editor's
 * preview of them go through this one function.
 *
 * The footer may hold sections of the store's own over and under its working
 * part (`groupAccepts`). They are drawn as a page's are (`renderBuilderPage`),
 * a form among them answered by the footer's own document (`source`, a
 * published footer's alone), and only a store that has some asks for them. The menus read for their own
 * links alone, never for those in a section.
 */
export async function builderNavigationOf(
  event: RequestEvent,
  groups: Readonly<Record<string, unknown>>,
  embeddedVideos: readonly EmbeddedVideo[],
  options: BuilderReadOptions & { source?: BuilderFormSource } = {},
): Promise<NavigationItems> {
  const featureOn = storeFeatureOf(event)
  const parsed = Object.entries(groups).map(([name, group]) => [name, parseDocument(group, 'group', builderBlocks, { featureOn, onSkip: logSkippedNode })] as const)
  const around = footerSectionsOf(event, parsed.find(([name]) => name === 'footer')?.[1], embeddedVideos, options)
  const resolved = parsed.map(([name, document]) => {
    const menus = document.order.filter(id => !groupAccepts(name).includes(sectionTypeOf(document, id)))
    return resolveIcons(onlySections(document, menus), builderBlocks)
  })
  const documents = resolved.map(({ document }) => document)
  const targets = await readLinkTargets(event, documents.flatMap(document => collectLinkRefs(document, builderBlocks)))
  const menus = documents.map(document => navigationItems(resolveLinks(document, targets, builderBlocks), builderBlocks))
  const icons: IconDrawings = Object.assign({}, ...resolved.map(({ drawings }) => drawings))
  const nodes = Object.assign({}, ...menus.map(menu => menu.nodes))
  const { icons: sectionIcons, ...sections } = await around
  Object.assign(icons, sectionIcons)
  return {
    ...Object.assign({}, ...menus),
    ...sections,
    ...(Object.keys(nodes).length > 0 && { nodes }),
    ...(Object.keys(icons).length > 0 && { icons }),
  }
}

const sectionTypeOf = (document: BuilderDocument, id: string) => parseVersionedType(document.sections[id]!.type)!.type

/** A document cut to the sections `ids`, so that nothing is read for another of them. */
const onlySections = (document: BuilderDocument, ids: string[]): BuilderDocument => ({
  ...document,
  order: ids,
  sections: Object.fromEntries(ids.map(id => [id, document.sections[id]!])),
})

/**
 * The store's own sections around the footer's working part, in the order
 * saved: those before it above, the others below, and all of them above where
 * a document has none, since a missing one is drawn last (`with_anchor` in
 * Django stores it there). A section the group does not take is left out.
 *
 * It never rejects. A read that only these sections need leaves them out and
 * says so (`readFailed`): the menus do not wait on it, and no cache keeps an
 * answer without them.
 */
async function footerSectionsOf(
  event: RequestEvent,
  footer: BuilderDocument | undefined,
  embeddedVideos: readonly EmbeddedVideo[],
  options: BuilderReadOptions & { source?: BuilderFormSource },
): Promise<Pick<NavigationItems, 'footerAbove' | 'footerBelow' | 'icons' | 'readFailed'>> {
  if (!footer) return {}
  const order = footer.order.filter(id => groupAccepts('footer').includes(sectionTypeOf(footer, id)))
  if (order.length === 0) return {}
  const anchor = footer.order.findIndex(id => sectionTypeOf(footer, id) === groupAnchor('footer'))
  let page: BuilderPage
  try {
    page = await renderBuilderPage(event, onlySections(footer, order), embeddedVideos, options)
  }
  catch (error) {
    log.error({ action: 'builder:footer-sections', error })
    return { readFailed: true }
  }
  const { sections, icons, readFailed } = page
  const isAbove = ({ id }: BuilderSection) => anchor === -1 || footer.order.indexOf(id) < anchor
  const above = sections.filter(isAbove)
  const below = sections.filter(section => !isAbove(section))
  return {
    ...(above.length > 0 && { footerAbove: above }),
    ...(below.length > 0 && { footerBelow: below }),
    ...(icons && { icons }),
    ...(readFailed && { readFailed }),
  }
}

/**
 * Whether a store feature is on for the store of the request: a block that
 * needs one that is off is left out of what the store draws (`parseDocument`),
 * with a warning, so turning a feature off never leaves a dead section on a
 * live page.
 */
export function storeFeatureOf(event: RequestEvent): (feature: StoreFeatureName) => boolean {
  return feature => eventStoreFeature(event, feature)
}
