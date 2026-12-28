export default defineNuxtPlugin({
  name: 'setup',
  parallel: true,
  dependsOn: ['auth'],
  async setup(nuxtApp) {
    // Skip API calls during build-time prerendering (no backend available)
    // import.meta.prerender is replaced at build time; the
    // x-nitro-prerender header it replaces here is client-supplied, so
    // a visitor could send it and skip session/cart bootstrap.
    if (import.meta.prerender) {
      return
    }

    // A private page the editor previews has no visitor: the server seats the
    // sample one (`PRIVATE_PAGES`), who travels in the payload, and the
    // browser restores nobody.
    const previewed = usePrivatePreview()
    if (previewed) {
      if (import.meta.server) {
        const { seatSampleVisitor } = await import('~/private-preview/server')
        await nuxtApp.runWithContext(() => seatSampleVisitor(previewed))
      }
      return
    }

    // Cached SSR renders (Nitro swr route rules — the routes in
    // shared/constants/prerender.ts) MUST stay anonymous: the payload of
    // this render is replayed to every visitor for the cache lifetime,
    // so fetching the triggering visitor's session/account/CART here
    // would bake their data into shared HTML. ``event.context.cache`` is
    // the same signal nuxt-auth-utils uses to skip its session fetch
    // (and to set ``payload.isCached``). setupCart is the concrete leak:
    // it forwards the request cookies and has no loggedIn guard, so even
    // a guest's cart would be cached (found in the 2026-08-28 SWR audit).
    if (import.meta.server && useRequestEvent()?.context?.cache) {
      return
    }

    const { loggedIn, user } = useUserSession()
    const askedByShopper = useSameShopper()
    const forgetShopper = useForgetShopper()
    const userStore = useUserStore()
    const { setupAccount } = userStore
    const cartStore = useCartStore()
    const { setupCart, refreshCart, cleanCartState } = cartStore
    const authStore = useAuthStore()
    const { setupConfig, setupSession, setupSessions, setupAuthenticators } = authStore
    const userNotificationStore = useUserNotificationStore()
    const { setupNotifications } = userNotificationStore
    const { syncFromUser: syncLanguageFromUser } = useUserLanguage()

    // Pages served from Nitro's cache (payload.isCached — see the server
    // guard above) or build-time prerender hydrate against ANONYMOUS
    // markup, so nothing user-specific may load before hydration or the
    // client vdom diverges from the SSR DOM. nuxt-auth-utils re-fetches
    // the session on app:suspense:resolve (its hook registers first and
    // hooks run serially, so ``loggedIn`` is accurate here); the
    // shopper watch below then restores account/cart/sessions for
    // logged-in users. Only two things fall through the cracks and are
    // done explicitly: the allauth config (needed by auth UI regardless)
    // and GUEST carts (cookie-bound, no sign-in to trigger the watch).

    // By WHO is signed in, not by whether somebody is: another account can
    // take the tab with no sign-out between (a tab that missed the logout
    // broadcast gets it from its next allauth answer). A new session of the
    // same account changes nothing. Registered before the first await, so a
    // change while the app boots is seen too.
    watch(() => user.value?.id, async (id, previous) => {
      // What was the one before's goes at once, before anything is awaited.
      // A guest's cart stays: Django's sign-in takes it over.
      if (previous !== undefined) {
        // It says itself when it fails, and never rejects; a cart read waits for it.
        void cleanCartState()
        if (id !== undefined) {
          forgetShopper()
          // The page stays, so what it shows is read again for the new shopper.
          void refreshNuxtData(ACCOUNT_DATA_KEYS)
        }
      }
      if (id === undefined) return

      // Once another has the tab, or none, the rest is theirs to run.
      const sameShopper = askedByShopper()
      await setupSession()
      if (!sameShopper()) return
      await Promise.allSettled([
        setupAccount(),
        setupSessions(),
        setupAuthenticators(),
        setupNotifications(),
      ])
      if (!sameShopper()) return
      await setupCart()
      if (!sameShopper()) return
      await syncLanguageFromUser()
    })

    const hydratesAnonymousMarkup = nuxtApp.payload.serverRendered
      && (Boolean(nuxtApp.payload.isCached) || Boolean(nuxtApp.payload.prerenderedAt))
    if (import.meta.client && hydratesAnonymousMarkup) {
      nuxtApp.hook('app:suspense:resolve', async () => {
        try {
          await setupConfig()
          if (!loggedIn.value) {
            await setupCart()
          }
        }
        catch (error) {
          log.error({ action: 'setup:cached-page-restore:failed', error })
        }
      })
      return
    }

    try {
      // Critical for SSR: config and session in parallel (both needed for initial render)
      await Promise.all([
        setupConfig(),
        setupSession(),
      ])

      // The cart the server read comes with the page, which hydrates over what
      // was drawn of it.
      const cartCame = cartStore.loaded

      // Cart and account needed for header UI during SSR
      await Promise.all([
        setupAccount(),
        ...(cartCame ? [] : [setupCart()]),
      ])

      // The sessions, authenticators and notifications the server did not
      // load come once the page has hydrated (`onNuxtReady`, nothing on the
      // server): in the store any earlier, a page that draws them hydrates
      // over markup made without them. So does the cart as it is by now,
      // where the server read one: another answer than the page was drawn
      // from would leave its buttons as the server drew them.
      //
      // ``Promise.allSettled`` (not ``Promise.all``) so one failing
      // call — e.g. an expired session token causing ``setupSessions``
      // to 401 — doesn't cancel the other two. Before this change a
      // single bad call silently left the notification bell empty even
      // though the /user/account/{id}/notifications endpoint returned
      // data fine.
      onNuxtReady(async () => {
        const results = await Promise.allSettled([
          setupSessions(),
          setupAuthenticators(),
          setupNotifications(),
          // It says itself when it fails, and never rejects.
          ...(cartCame ? [refreshCart()] : []),
        ])
        results.forEach((r, i) => {
          if (r.status === 'rejected') {
            const name = ['setupSessions', 'setupAuthenticators', 'setupNotifications'][i]
            log.warn({ tag: 'setup', message: `deferred ${name} failed`, error: r.reason })
          }
        })
        // A page that is never idle still gets them.
      }, { timeout: 2000 })
    }
    catch (error) {
      log.error({ action: 'setup:failed', error })
    }
  },
})
