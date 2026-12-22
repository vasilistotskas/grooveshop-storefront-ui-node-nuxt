/**
 * The store's crop position for blog covers (`TenantConfig.blogCoverCropPosition`,
 * Django's `BLOG_COVER_CROP_POSITION` store setting), in every design: what
 * each renderer of one passes to the media service as its `position`, so every
 * rendition of a cover shows the same part of the photograph. The RSS feed
 * reads the field from its request's tenant.
 *
 * Synchronous and never fetched, like `useStoreFeature`. Only the store's type
 * allows no tenant: a page renders only for a resolved one.
 */
export function useBlogCoverPosition() {
  const tenantStore = useTenantStore()
  return computed(() => tenantStore.config?.blogCoverCropPosition)
}
