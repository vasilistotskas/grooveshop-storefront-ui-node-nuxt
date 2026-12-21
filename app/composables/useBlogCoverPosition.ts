/**
 * The store's crop position for blog covers, in every design: what each
 * renderer of one passes to the media service as its `position`
 * (`shared/utils/blogCoverPosition.ts`; the RSS feed reads that directly).
 *
 * Synchronous and never fetched, like `useStoreFeature`.
 */
export function useBlogCoverPosition() {
  const tenantStore = useTenantStore()
  return computed(() => blogCoverPosition(tenantStore.config))
}
