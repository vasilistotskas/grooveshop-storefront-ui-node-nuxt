/**
 * Where the media service cuts a blog cover to a shape, as the store chose
 * (`TenantConfig.blogCoverCropPosition`, Django's `BLOG_COVER_CROP_POSITION`
 * store setting): every rendition of a cover asks for the same one, so all of
 * them show the same part of the photograph.
 *
 * The API declares the field optional; an answer without it, like a render
 * with no resolved store, means Django's declared default, `attention`.
 */
export function blogCoverPosition(
  tenant: Pick<TenantConfig, 'blogCoverCropPosition'> | null | undefined,
): string {
  const position = tenant?.blogCoverCropPosition ?? 'attention'
  // The media service's spelling, which the image provider writes too: a URL
  // built without the provider (the RSS feed) must name the same rendition.
  return position === 'centre' ? 'center' : position
}
