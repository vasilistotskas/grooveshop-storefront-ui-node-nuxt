/**
 * The links of a header nobody set (`standardHeaderLinks`), less every one
 * whose page the store's features switch off. Each design words them itself:
 * a word may be its header's own text (`label` is the key).
 */
export function useStandardHeader(design?: string): ComputedRef<StandardHeaderLink[]> {
  const tenantStore = useTenantStore()
  return computed(() => {
    const blocked = blockedFeaturePaths(tenantStore.config)
    return standardHeaderLinks(design).filter(({ route }) => !isFeaturePathBlocked(route, blocked))
  })
}
