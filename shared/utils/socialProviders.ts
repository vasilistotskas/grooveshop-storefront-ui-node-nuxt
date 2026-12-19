/**
 * The social sign-in providers a shopper can actually use on the store.
 *
 * allauth lists every provider the store allows and has an app row for,
 * credentials or not; a provider without a client id cannot sign anyone
 * in. The storefront signs shoppers in with allauth's app client: it runs
 * the provider's OAuth itself (`server/routes/auth/`) and hands the
 * provider's token to allauth (`provider/token`), which takes a token only
 * from a provider that offers the `provider_token` flow. A provider that
 * offers only `provider_redirect` (GitHub, Discord) has no way in: allauth
 * documents that flow for its browser client, which Django does not serve
 * (`HEADLESS_CLIENTS = ("app",)`), and the app client's redirect keeps the
 * OAuth state in a session no browser cookie points to.
 *
 * One rule for the sign-in buttons (`useSocialProviders`), the providers a
 * signed-in shopper can link (`useProviderAccounts`) and the OAuth routes
 * (`requireSocialProvider`), so a provider has a route exactly when it has
 * a button.
 */
export function usableSocialProviders(
  config: { socialaccount?: { providers: AllAuthProvider[] } } | null | undefined,
): AllAuthProvider[] {
  return (config?.socialaccount?.providers ?? [])
    .filter(provider => provider.client_id !== '' && provider.flows.includes('provider_token'))
}
