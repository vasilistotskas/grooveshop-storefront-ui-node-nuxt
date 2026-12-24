/** The current store's design's own control or card for a shared section (`resolvePart`), or the platform's. */
export function useDesignPart<K extends DesignPartKey>(key: K) {
  const tenantStore = useTenantStore()
  return computed(() => resolvePart(key, tenantStore.schemaName))
}
