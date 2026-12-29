import { withQuery } from 'ufo'
import type { Composer } from 'vue-i18n'
import type { RouteMapI18n } from 'vue-router'

interface AuthEvent {
  signedUp: boolean
  method: GA4SignUpData['method']
  /**
   * The id of Django's own Meta event for this sign-up, when it sends one: the
   * pixel's goes out under it, so Meta counts the two once.
   */
  metaEventId?: string
}

export default defineNuxtPlugin({
  name: 'auth',
  parallel: true,
  async setup(nuxtApp) {
    // Skip during build-time prerendering (no backend available)
    // import.meta.prerender is replaced at build time; the
    // x-nitro-prerender header it replaces here is client-supplied, so
    // a visitor could send it and skip session/cart bootstrap.
    if (import.meta.prerender) {
      return
    }
    // Nobody signs in or out on a private page's preview (`PRIVATE_PAGES`).
    if (usePrivatePreview()) return

    const { fetch, clear, user, loggedIn, session } = useUserSession()
    const authStore = useAuthStore()
    const userStore = useUserStore()
    const userNotificationStore = useUserNotificationStore()
    const { clearAuthState } = authStore
    const { clearAccountState } = userStore
    const { clearNotificationsState } = userNotificationStore

    const authState = useState<AllAuthResponse | AllAuthResponseError>('auth-state')
    const authEvent = useState<AuthChangeEventType>('authEvent')
    // Set inside the auth:change hook from `explicit` — not by the calling component — so the flag is always visible to the watcher that reads it.
    const userInitiatedLogout = useState<boolean>('auth:userInitiatedLogout', () => false)

    const previousAuthState = ref<AllAuthResponse | AllAuthResponseError | null>(
      authState.value,
    )

    // The account menus' standing (tier, points, business account), the unseen
    // notifications' count, the loyalty balance and history and the referral
    // code. Their keys hold no user id, so they are dropped whenever the
    // shopper they were read for is gone.
    const ACCOUNT_DATA_KEYS = ['account-quick-menu-summary', 'unseenNotificationsCount', 'loyalty-summary', 'loyalty-transactions', 'loyalty-referral']

    // At once, so an answer in the same tick is already told (`useSameShopper`).
    const shopperTurn = useState(SHOPPER_TURN_STATE, () => 0)
    if (import.meta.client) watch(() => user.value?.id, () => shopperTurn.value++, { flush: 'sync' })

    // Another account took the tab with no sign-out between: a tab that missed
    // the logout broadcast (`websocket.client.ts`) gets its session with the
    // next allauth answer. All the tab holds in memory is the one before's, so
    // the page is loaded anew and nothing is cleared piece by piece. Never from
    // or to nobody, and the watch is not immediate, so the id a page starts with
    // does not set it off: it cannot repeat itself. Forced: a second swap within
    // `reloadNuxtApp`'s ten seconds would be ignored. `usePageHold` is not
    // asked: an order or a form under way would go on under the new session.
    // The page editor has a staff session of its own, and an upload under way
    // there is lost with the page (its drafts are saved on `pagehide`).
    if (import.meta.client) {
      watch(() => user.value?.id, (id, previous) => {
        if (id !== undefined && previous !== undefined) reloadNuxtApp({ force: true })
      })
    }

    const reportedSignups = new WeakSet<object>()
    // An answer that arrives on a page whose address holds a secret (a
    // provider's callback) is reported once the visitor has left it: no
    // tracker runs there (`useTrackingAllowed`), and every hit carries the
    // address.
    const trackingAllowed = useTrackingAllowed()
    let heldAuthEvent: AuthEvent | null = null
    async function reportAuthEvent(event: AuthEvent) {
      // The tenant store gets its tracker ids after plugin setup.
      await nuxtApp.runWithContext(() => {
        try {
          const ga4 = useGA4()
          if (event.signedUp) ga4.trackSignUp({ method: event.method })
          else ga4.trackLogin({ method: event.method })
        }
        catch {
          log.warn('auth', 'Could not report authentication to GA4')
        }
        if (!event.signedUp) return
        try {
          useMetaPixel().trackCompleteRegistration({ status: 'completed' }, { eventID: event.metaEventId })
        }
        catch (pixelErr) {
          log.warn(
            'auth:metaCompleteRegistration',
            String((pixelErr as Error)?.message ?? pixelErr),
          )
        }
        try {
          useTikTokPixel().trackCompleteRegistration()
        }
        catch (pixelErr) {
          log.warn(
            'auth:tiktokCompleteRegistration',
            String((pixelErr as Error)?.message ?? pixelErr),
          )
        }
      })
    }
    if (import.meta.client) {
      useRouter().afterEach(async () => {
        if (!heldAuthEvent || !trackingAllowed.value) return
        const event = heldAuthEvent
        heldAuthEvent = null
        await reportAuthEvent(event)
      })
    }
    nuxtApp.hook('auth:change', async ({ detail: newAuthState, explicit, accountDeleted }) => {
      authState.value = newAuthState
      // Read before `fetch()` moves it.
      const signedInBefore = loggedIn.value

      // Sync nuxt-auth-utils' `loggedIn` ref from the server BEFORE
      // dispatching the navigation handler. Otherwise the route-change
      // handler (auth.global.ts) reads a stale `loggedIn` and bounces
      // a freshly-logged-in user to /account/login?next=/account.
      if (isAllAuthResponseSuccess(newAuthState) && newAuthState.meta?.is_authenticated) {
        await fetch()
      }

      const newEvent = determineAuthChangeEvent(newAuthState, previousAuthState.value, signedInBefore)
      previousAuthState.value = newAuthState

      // Django says `signed_up` once, on the first signed-in answer of the
      // session that made the account (an e-mail sign-up's verification, a
      // provider sign-in). A sign-up's own answer comes before there is an
      // account. Mark the answer even without consent so replaying it cannot
      // backfill a hit.
      const signedUp = newAuthState.status === 200
        && 'signed_up' in newAuthState.meta && newAuthState.meta.signed_up === true
      if (import.meta.client && (signedUp ? !reportedSignups.has(newAuthState) : newEvent === AuthChangeEvent.LOGGED_IN)) {
        if (signedUp) reportedSignups.add(newAuthState)
        const methods = 'data' in newAuthState && 'methods' in newAuthState.data
          ? newAuthState.data.methods
          : undefined
        const metaEventId = signedUp ? newAuthState.meta.signed_up_event_id : undefined
        const event = { signedUp, method: authMethod(methods), metaEventId }
        if (trackingAllowed.value) await reportAuthEvent(event)
        else heldAuthEvent = event
      }

      if (newEvent === null) {
        // Equivalent steady state — nothing actionable. Don't write to
        // authEvent (avoids "Unhandled auth event" log spam on every
        // page load when SSR carried LOGGED_IN over and the client's
        // setupSession reconciles identical state).
        return
      }

      authEvent.value = newEvent

      if (explicit && newEvent === AuthChangeEvent.LOGGED_OUT) {
        userInitiatedLogout.value = true
      }

      log.info({ tag: 'auth', message: 'State changed', event: newEvent, explicit: !!explicit })

      // Dispatch directly inside the hook body — NOT via watch(authEvent).
      // Vue's `watch` collapses consecutive equal values, so two same-event
      // dispatches in quick succession (e.g. WebAuthn signup: GET options
      // → PUT credential → POST signup, where intermediate steps may emit
      // identical FLOW_UPDATED events) would silently drop the second
      // navigation. Dispatching in the hook body fires every time.
      switch (newEvent) {
        case AuthChangeEvent.LOGGED_OUT:
          log.info('auth', 'Logged out')
          await handleLoggedOut({ accountDeleted: Boolean(accountDeleted) })
          break
        case AuthChangeEvent.LOGGED_IN:
          log.info('auth', 'Logged in')
          await handleLoggedIn()
          break
        case AuthChangeEvent.REAUTHENTICATED:
          log.info('auth', 'Reauthenticated')
          await handleReauthenticated()
          break
        case AuthChangeEvent.REAUTHENTICATION_REQUIRED:
          log.info('auth', 'Reauthentication required')
          await handleReauthenticationRequired()
          break
        case AuthChangeEvent.FLOW_UPDATED:
          log.info('auth', 'Flow updated')
          await navigateToPendingFlow(authState.value)
          break
      }
    })

    nuxtApp.provide('authState', authState)

    const SIGN_OUT_FAILED_TOAST_ID = 'auth:sign-out'
    let signingOut = false
    let failureToastShown = false

    async function clearSessionOnServer(): Promise<boolean> {
      try {
        await clear()
        return true
      }
      catch (error) {
        const status = statusOf(error)
        // 401/410 means the server already considers the session gone.
        // `clear()` threw before resetting the client ref, so clear it here
        // and finish the sign-out normally.
        if (status === 401 || status === 410) {
          session.value = null
          return true
        }
        log.error({ action: 'auth:loggedOut', error })
        return false
      }
    }

    function surfaceSignOutFailure(options: { explicit: boolean, accountDeleted: boolean }) {
      if (!import.meta.client) return
      try {
        nuxtApp.runWithContext(() => {
          const toast = useToast()
          const { t } = nuxtApp.$i18n as Composer
          failureToastShown = true
          // Only a shopper who pressed "Sign out" is still signed in. The other
          // two are signed in nowhere: their session is left in this tab only.
          const [title, description] = options.accountDeleted
            ? [t('auth.account_deleted_sign_out_failed_title'), t('auth.account_deleted_sign_out_failed_description')]
            : options.explicit
              ? [t('auth.sign_out_failed_title'), t('auth.sign_out_failed_description')]
              : [t('auth.session_expired_title'), t('auth.session_expired_sign_out_failed_description')]
          toast.add({
            id: SIGN_OUT_FAILED_TOAST_ID,
            ...TOAST_RESET,
            title,
            description,
            color: 'error',
            duration: 0,
            actions: [{
              label: t('auth.sign_out_retry'),
              color: 'neutral' as const,
              variant: 'outline' as const,
              onClick: (event?: Event) => {
                event?.stopPropagation()
                void handleLoggedOut(options)
              },
            }],
          })
        })
      }
      catch (toastError) {
        log.warn({ tag: 'auth', message: 'Failed to surface sign-out-failed toast', error: toastError })
      }
    }

    async function handleLoggedOut(options: { explicit?: boolean, accountDeleted?: boolean } = {}) {
      if (signingOut) return
      signingOut = true
      const wasExplicit = options.explicit ?? userInitiatedLogout.value
      userInitiatedLogout.value = false
      const accountDeleted = Boolean(options.accountDeleted)
      try {
        // No `loggedIn.value` guard — when this fires from a server-driven
        // 410, the session.delete.ts finally block has already cleared
        // the server cookie, but the client `loggedIn` ref may not have
        // synced yet. `clear()` is idempotent, so calling it unconditionally
        // is safe and ensures the client state catches up.
        log.info('auth', 'Clearing user session')
        // A guest's own 401 ends here too, and nobody signed out: their
        // conversation with the assistant stays.
        const signedOut = loggedIn.value
        const cleared = await clearSessionOnServer()
        if (!cleared) {
          surfaceSignOutFailure({ explicit: wasExplicit, accountDeleted })
          return
        }
        // Only once the session has gone: what a read answers while it is
        // going is cleared with the rest, and what answers later is dropped
        // by the read itself (`useSameShopper`). On failure the tab still
        // holds the session, so the lists and notifications stay with it.
        await nuxtApp.runWithContext(() => forgetShopper(signedOut))
        if (failureToastShown && import.meta.client) {
          failureToastShown = false
          try {
            nuxtApp.runWithContext(() => useToast().remove(SIGN_OUT_FAILED_TOAST_ID))
          }
          catch (toastError) {
            log.warn({ tag: 'auth', message: 'Failed to remove sign-out-failed toast', error: toastError })
          }
        }
        if (!wasExplicit && import.meta.client) {
          // Session was killed by the server (410/401) — surface it so the
          // user isn't silently redirected mid-task. Composables need the
          // Nuxt context from the plugin setup; the watcher that drives us
          // fires after hydration so wrap in runWithContext.
          try {
            nuxtApp.runWithContext(() => {
              const toast = useToast()
              const { t } = nuxtApp.$i18n as Composer
              toast.add({
                title: t('auth.session_expired_title'),
                description: t('auth.session_expired_description'),
                color: 'warning',
                icon: 'i-heroicons-lock-closed',
              })
            })
          }
          catch (toastError) {
            log.warn({ tag: 'auth', message: 'Failed to surface session-expired toast', error: toastError })
          }
        }
        return await navigateToUrl({ path: RedirectToURLs.LOGOUT_REDIRECT_URL })
      }
      catch (error) {
        log.error({ action: 'auth:loggedOut', error })
      }
      finally {
        signingOut = false
      }
    }

    /** Drops what the tab keeps of the signed-in shopper; the cart is `setup.ts`'s. */
    function forgetShopper(signedOut: boolean) {
      if (signedOut) useShopChatReset()()
      clearAuthState()
      clearAccountState()
      clearNotificationsState()
      // The next shopper must not read the signed-out one's.
      clearNuxtData(ACCOUNT_DATA_KEYS)
      clearNuxtState(MARKETING_OPT_OUT_STATE)
      clearNuxtState([ADDED_EMAIL_STATE, STORE_FORMS_STATE])
    }

    async function handleLoggedIn() {
      try {
        // Kept only for starting a sign-in again, which is now done.
        clearNuxtState(AUTH_ADDRESS_STATE)
        const router = useRouter()
        // `returnPath` drops a destination off the store and one that is
        // an auth page itself (no return to the sign-in form).
        const returnToPath = returnPath(router.currentRoute.value.query.next) as keyof RouteMapI18n | undefined
        return await navigateToUrl({ path: returnToPath ?? RedirectToURLs.LOGIN_REDIRECT_URL })
      }
      catch (error) {
        log.error({ action: 'auth:loggedIn', error })
      }
    }

    async function handleReauthenticated() {
      try {
        const router = useRouter()
        const safeNext = returnPath(router.currentRoute.value.query.next) as keyof RouteMapI18n | undefined
        return await navigateToUrl({ path: safeNext || RedirectToURLs.LOGIN_REDIRECT_URL })
      }
      catch (error) {
        log.error({ action: 'auth:reauthenticated', error })
      }
    }

    async function handleReauthenticationRequired() {
      try {
        const next = returnTarget(useRouter().currentRoute.value)
        const flowPath = reauthenticationPath(flowsOf(authState.value))
        if (flowPath) {
          log.info('auth', 'Navigating to reauthentication flow')
          return await navigateToUrl({ path: flowPath, query: next ? { next } : undefined })
        }
        else {
          log.warn('auth', 'No reauthentication flow found')
        }
      }
      catch (error) {
        log.error({ action: 'auth:reauthenticationRequired', error })
      }
    }

    async function navigateToUrl({ path, query }: { path: keyof RouteMapI18n, query?: Record<string, string> }) {
      try {
        const localePath = useLocalePath()
        // A string, not `{ path }`: the router keeps only the pathname of a
        // location object's path, which dropped `next`'s query and hash.
        const url = withQuery(localePath(path), query ?? {})
        log.info({ tag: 'auth', message: 'Navigating to URL', url })
        return nuxtApp.runWithContext(() => moveShopperTo(url))
      }
      catch (error) {
        log.error({ action: 'auth:navigate', error })
      }
    }
  },
})
