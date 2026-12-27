import type { RouteLocationNormalized } from 'vue-router'

export default defineNuxtRouteMiddleware(
  async (to, _from) => {
    const nuxtApp = useNuxtApp()
    const signedIn = useSignedInAt(to)
    const localePath = useLocalePath()
    // A store without customer accounts has no sign-in page to send a guest
    // to: an account page answers 404 itself (`customer-accounts-enabled`).
    const customerAccounts = useStoreFeature('customerAccounts')

    // The session is asked for by a protected page alone: any other opens without waiting for it.
    const verifyAuthenticatedRoutes = async (
      to: RouteLocationNormalized,
    ) => {
      const routeName = nuxtApp.$routeBaseName(to)
      if (!routeName) return
      if (!customerAccounts.value || !isRouteProtected(String(routeName)) || await signedIn() !== false) return
      return nuxtApp.runWithContext(() =>
        // The page's path, its query only where the page marks it view
        // state (`returnTarget`): a query can hold a token.
        navigateTo(localePath({ name: RedirectToURLs.LOGIN_URL, query: { next: returnTarget(to) } })),
      )
    }

    return await verifyAuthenticatedRoutes(to)
  },
)
