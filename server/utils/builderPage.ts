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
 */
export async function builderNavigationOf(event: RequestEvent, groups: Readonly<Record<string, unknown>>): Promise<NavigationItems> {
  const featureOn = storeFeatureOf(event)
  const resolved = Object.values(groups).map(group => resolveIcons(parseDocument(group, 'group', builderBlocks, { featureOn, onSkip: logSkippedNode }), builderBlocks))
  const documents = resolved.map(({ document }) => document)
  const targets = await readLinkTargets(event, documents.flatMap(document => collectLinkRefs(document, builderBlocks)))
  const menus = documents.map(document => navigationItems(resolveLinks(document, targets, builderBlocks), builderBlocks))
  const icons: IconDrawings = Object.assign({}, ...resolved.map(({ drawings }) => drawings))
  const nodes = Object.assign({}, ...menus.map(menu => menu.nodes))
  return {
    ...Object.assign({}, ...menus),
    ...(Object.keys(nodes).length > 0 && { nodes }),
    ...(Object.keys(icons).length > 0 && { icons }),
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
