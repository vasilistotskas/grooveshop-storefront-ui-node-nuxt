/**
 * The social sign-in providers a shopper can actually use on this store
 * (`usableSocialProviders`). The sign-in and sign-up pages ask this one
 * list both whether to draw the "or" divider and which buttons to draw
 * under it. Counting every listed provider, usable or not, left a divider
 * and a heading over an empty row on a store with none set up.
 *
 * `signIn(provider)` starts a sign-in with one of them through the
 * storefront's own OAuth route (`providerRedirect`). It may make an account, so
 * a refusal of marketing email ticked in this visit is kept for it first.
 */
export function useSocialProviders() {
  const authStore = useAuthStore()
  const { config } = storeToRefs(authStore)

  const providers = computed<AllAuthProvider[]>(() => usableSocialProviders(config.value))

  const { providerRedirect } = useAllAuthAuthentication()

  function signIn(provider: AllAuthProvider) {
    keepMarketingOptOutForProvider()
    providerRedirect(provider)
  }

  return { providers, hasProviders: computed(() => providers.value.length > 0), signIn }
}
