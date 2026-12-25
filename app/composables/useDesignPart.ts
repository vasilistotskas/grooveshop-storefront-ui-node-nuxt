/**
 * The current store's design's own control or card for a shared section
 * (`resolvePart`), or the platform's. The search field is one of them: its
 * design's own field and the palette it opens, so a page has one search
 * whichever field a shopper uses.
 */
export function useDesignPart<K extends DesignPartKey>(key: K) {
  const tenantStore = useTenantStore()
  return computed(() => resolvePart(key, tenantStore.schemaName))
}
