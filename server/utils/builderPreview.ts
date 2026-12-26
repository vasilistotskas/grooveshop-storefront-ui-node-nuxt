import type { RequestEvent } from 'nuxt/server'

/**
 * A page Django resolved as if some drafts were released (`builder/preview/
 * resolve`, or a share link's frozen drafts), made ready for the canvas seam
 * (`useBuilderCanvasPreview`): the page through the published pipeline
 * (`builderPageOf`) and the store's menus from the groups
 * (`builderNavigationOf`), so a preview draws what publishing would serve.
 * Links follow the published store: a link to a page that is not published is
 * hidden, as it would be until that page is.
 *
 * The editor's preview and a share link both answer through this one function.
 * The editor's keeps (`keepHidden`) a node the page would leave out for lack
 * of data, so the merchant sees why it is empty; a share link shows what
 * visitors will see.
 */
export async function builderPreviewOf(
  event: RequestEvent,
  documentKey: string,
  resolving: Promise<Pick<PublishedPage, 'page' | 'groups'> & { embeddedVideos: readonly EmbeddedVideo[] }>,
  options: BuilderReadOptions = {},
): Promise<BuilderPreviewResponse> {
  const resolved = await resolving
  const [page, navigation] = await Promise.all([
    builderPageOf(event, parseBuilderDocumentKey(documentKey).name, resolved, options),
    builderNavigationOf(event, resolved.groups, resolved.embeddedVideos, options),
  ])
  return { pages: { [documentKey]: page }, navigation }
}
