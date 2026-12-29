import { parsePath, withQuery } from 'ufo'
import type { Router } from 'vue-router'
import type { FetchResponse } from 'ofetch'
import type { H3Error } from 'h3'
import { zAllAuthFlow } from '~~/shared/openapi-allauth/zod.gen'
import { zReauthenticationRequired } from '~~/shared/openapi/zod.gen'

export interface AuthChangeMeta {
  explicit?: boolean
  accountDeleted?: boolean
}

/** The end of a sign-in being told, and whose it is: the tab's turn then (`useSameShopper`). */
interface Ending {
  turn: number
  told: Promise<void>
}
/** The last one of each app, for whoever else finds that sign-in ended meanwhile. By app: the server renders many at once. */
const endings = new WeakMap<object, Ending>()

/** Whether an answer says that nobody is signed in, and no sign-in is under way. */
const saysNobodyIsSignedIn = (answer: AllAuthResponse | AllAuthResponseError) =>
  answer.status === 410 || (answer.status === 401 && !answer.meta?.is_authenticated && !getPendingFlow(answer))

/**
 * Tells the app what an answer says of who is signed in (`auth:change`), the one
 * way to. A sign-in ends once however many hear of it (allauth's 410, a refused
 * token, another tab's sign-out, the shopper's own): who does while it ends
 * waits for that, so the shopper is told once. Another sign-in may have taken the
 * tab while the page still moves for the one before: its end is one of its own.
 */
export const callAuthChangeHook = async (
  authData: AllAuthResponse | AllAuthResponseError,
  meta: AuthChangeMeta = {},
) => {
  const nuxtApp = useNuxtApp()
  const tell = async () => {
    await nuxtApp.callHook('auth:change', { detail: authData, ...meta })
  }
  if (!saysNobodyIsSignedIn(authData)) return await tell()
  const turn = useState(SHOPPER_TURN_STATE, () => 0).value
  const running = endings.get(nuxtApp)
  if (running?.turn === turn) return await running.told
  const ending: Ending = { turn, told: tell().finally(() => {
    if (endings.get(nuxtApp) === ending) endings.delete(nuxtApp)
  }) }
  endings.set(nuxtApp, ending)
  await ending.told
}

// Synthetic 410 response — for surfacing a server-driven session expiry
// (e.g. a call Django refuses the token of, cross-tab logout) through the canonical
// auth:change pipeline so all stores clear and navigation happens. Calling
// useUserSession().clear() in isolation leaves Pinia stores stale and
// skips the LOGOUT_REDIRECT_URL navigation.
export const SYNTHETIC_EXPIRED_SESSION: AllAuthResponseError = Object.freeze({
  status: 410,
  data: { flows: [] },
  meta: { is_authenticated: false },
}) as unknown as AllAuthResponseError

/**
 * Takes the shopper to `url` for something that happened, whoever found it out.
 * In the browser that is the router's own push: while a page's guard waits
 * (the checkout's reads the cart), Nuxt's `navigateTo` navigates nowhere, it only
 * gives the guard an address to return.
 */
export function moveShopperTo(url: string) {
  return import.meta.server ? navigateTo(url) : useRouter().push(url)
}

/**
 * For whoever asked something of Django as the signed-in shopper and got
 * `error`: when it says that Django takes their token no more (a 401: it ran out,
 * or their password was changed elsewhere), the sign-in ends in this browser
 * too, once however many calls find out, and the shopper is told
 * (`callAuthChangeHook`). Says whether it did.
 *
 * Not for a 403, which Django gives to a shopper it knows, nor for a guest. On
 * the server the page goes on, and the browser finds out once it is live.
 */
export async function endRejectedSession(error: unknown): Promise<boolean> {
  if (import.meta.server || statusOf(error) !== 401) return false
  if (useUserSession().loggedIn.value) {
    await callAuthChangeHook(SYNTHETIC_EXPIRED_SESSION)
    return true
  }
  // The shopper is out already: this is of the sign-in that is being ended, if one is.
  const running = endings.get(useNuxtApp())
  await running?.told
  return running !== undefined
}

export const onAllAuthResponse = async (
  response: FetchResponse<AllAuthResponse>,
  meta: AuthChangeMeta = {},
) => {
  if (!response || !response._data) return
  log.info({ tag: 'auth', message: 'onAllAuthResponse', status: response.status })
  // Only fire auth:change for responses that carry auth state (meta.is_authenticated).
  // Some endpoints (e.g. TOTP SVG) return `meta` with domain-specific fields (secret,
  // totp_svg) but no `is_authenticated` — treating those as auth state would make
  // determineAuthChangeEvent see is_authenticated=false and trigger an erroneous
  // LOGGED_OUT event.
  if (response.status === 200 && response._data.meta?.is_authenticated !== undefined) {
    log.info('auth', 'Auth response 200 with meta, calling auth:change hook')
    await callAuthChangeHook(response._data, meta)
  }
}

export const onAllAuthResponseError = async (
  response: FetchResponse<H3Error<AllAuthResponseError>>,
  meta: AuthChangeMeta = {},
) => {
  if (!response || !response._data) return
  log.info({ tag: 'auth', message: 'onAllAuthResponseError', status: response.status })
  if (![401, 410].includes(response.status)) return
  if (response._data.data) {
    log.info('auth', 'Status includes 401 or 410')
    await callAuthChangeHook(response._data.data, meta)
  }
  // A 410 whose payload was lost to the production error handler
  // (thrown-route strip) is still unambiguous: allauth only emits 410
  // when the session is dead. Route the synthetic payload through the
  // canonical pipeline so stores clear, navigation runs, and the expiry
  // toast fires — the old payload gate left mid-page expiries silent.
  // A payload-less 401 stays silent on purpose: that is the deliberate
  // terminal "not signed in" throw for anonymous flows (see
  // forwardAllAuthFlow), and firing LOGGED_OUT there would toast every
  // anonymous visitor.
  else if (response.status === 410) {
    log.warn('auth', 'Session expired (410) with missing payload — firing synthetic expiry')
    await callAuthChangeHook(SYNTHETIC_EXPIRED_SESSION, meta)
  }
}

export const authInfo = (
  response?: AllAuthResponse | AllAuthResponseError | null,
): AuthInfo => {
  if (!response) {
    return {
      isAuthenticated: false,
      requiresReauthentication: false,
      user: null,
      pendingFlow: null,
    }
  }
  const responseMeta = 'meta' in response ? response.meta as { is_authenticated?: boolean | null } | undefined : undefined
  const isAuthenticated = responseMeta?.is_authenticated === true
  const requiresReauthentication = isAuthenticated && response.status === 401
  const pendingFlow = flowsOf(response).find(flow => flow.is_pending) ?? null
  const user = isAuthenticated && isAllAuthResponseSuccess(response) ? response.data.user : null
  log.info({ tag: 'auth', message: 'Auth info', isAuthenticated, requiresReauthentication, hasPendingFlow: !!pendingFlow })
  return {
    isAuthenticated,
    requiresReauthentication,
    user,
    pendingFlow,
  }
}

/**
 * What changed for the shopper, from the answer before this one to this one.
 * `signedInBefore` is whether the app already knew a shopper as signed in
 * when the answer arrived. A signed-in answer is a sign-in in this tab only
 * when it did not: a page load reading its session, a sign-in made in another
 * tab (`websocket.client.ts` syncs the session before anything reads allauth)
 * and another shopper's session taking this one's place all leave the page
 * where it is.
 */
export const determineAuthChangeEvent = (
  newAuthState: AllAuthResponse | AllAuthResponseError,
  previousAuthState: AllAuthResponse | AllAuthResponseError | null | undefined,
  signedInBefore: boolean,
): AuthChangeEventType | null => {
  log.info({ tag: 'auth', message: 'Determining auth change event', newStatus: newAuthState.status, previousStatus: previousAuthState?.status })

  const currentAuthInfo = authInfo(newAuthState)
  const previousAuthInfo = authInfo(previousAuthState)
  // 410 GONE means the server tore down the session (expired, revoked,
  // or torn down via explicit logout). Surface as LOGGED_OUT and let the
  // auth plugin's `handleLoggedOut` decide whether to toast — it already
  // checks the `userInitiatedLogout` flag so an explicit logout stays
  // silent and a server-initiated expiry shows exactly one toast.
  if (newAuthState.status === 410) {
    return AuthChangeEvent.LOGGED_OUT
  }

  let effectivePreviousAuthInfo = previousAuthInfo
  if (
    previousAuthInfo.user
    && currentAuthInfo.user
    && previousAuthInfo.user.id !== currentAuthInfo.user.id
  ) {
    log.warn('auth', 'Previous auth info user ID does not match current auth info user ID')
    effectivePreviousAuthInfo = {
      isAuthenticated: false,
      requiresReauthentication: false,
      user: null,
      pendingFlow: null,
    }
  }

  const wasAuthenticated = effectivePreviousAuthInfo.isAuthenticated
  const isAuthenticated = currentAuthInfo.isAuthenticated
  const wasReauthRequired = effectivePreviousAuthInfo.requiresReauthentication
  const isReauthRequired = currentAuthInfo.requiresReauthentication

  if (!wasAuthenticated && isAuthenticated) {
    log.info('auth', 'Was not authenticated and is authenticated')
    if (isReauthRequired) return AuthChangeEvent.REAUTHENTICATION_REQUIRED
    if (!signedInBefore) return AuthChangeEvent.LOGGED_IN
  }
  if (wasAuthenticated && isAuthenticated) {
    log.info('auth', 'Was authenticated and is authenticated')
    if (!wasReauthRequired && isReauthRequired) return AuthChangeEvent.REAUTHENTICATION_REQUIRED
    if (wasReauthRequired && !isReauthRequired) return AuthChangeEvent.REAUTHENTICATED
    if (methodsHaveIncreased(previousAuthState, newAuthState)) return AuthChangeEvent.REAUTHENTICATED
    if (wasReauthRequired && isReauthRequired) return AuthChangeEvent.REAUTHENTICATION_REQUIRED
  }
  if (!wasAuthenticated && !isAuthenticated) {
    log.info('auth', 'Was not authenticated and is not authenticated')
    return hasFlowUpdated(previousAuthInfo.pendingFlow, currentAuthInfo.pendingFlow)
      ? AuthChangeEvent.FLOW_UPDATED
      : AuthChangeEvent.LOGGED_OUT
  }
  if (wasAuthenticated && !isAuthenticated) {
    log.info('auth', 'Was authenticated and is not authenticated')
    return AuthChangeEvent.LOGGED_OUT
  }
  return null
}

function methodsHaveIncreased(
  previousAuthState: AllAuthResponse | AllAuthResponseError | null | undefined,
  newAuthState: AllAuthResponse | AllAuthResponseError,
): boolean {
  if (
    previousAuthState
    && 'data' in previousAuthState
    && 'data' in newAuthState
    && 'methods' in previousAuthState.data
    && 'methods' in newAuthState.data
    && previousAuthState.data.methods
    && newAuthState.data.methods
  ) {
    return previousAuthState.data.methods.length < newAuthState.data.methods.length
  }
  return false
}

function hasFlowUpdated(
  previousFlow: AllAuthFlow | null,
  currentFlow: AllAuthFlow | null,
): boolean {
  if (currentFlow && (!previousFlow || currentFlow.id !== previousFlow.id)) {
    return true
  }
  return currentFlow?.is_pending ?? false
}

export const pickPreferredAuthenticatorType = (
  types: readonly string[] | undefined | null,
): string | undefined => {
  if (!types || !types.length) return undefined
  const preferred = AUTHENTICATOR_TYPE_PRIORITY.find(t => types.includes(t))
  return preferred ?? types[0]
}

/** The authenticator types in the order the shopper is offered them; unknown ones last. */
export const sortAuthenticatorTypes = <T extends string>(types: readonly T[] | undefined | null): T[] => {
  const rank = (type: T) => {
    const index = AUTHENTICATOR_TYPE_PRIORITY.findIndex(priority => priority === type)
    return index === -1 ? Number.MAX_SAFE_INTEGER : index
  }
  return (types ?? []).toSorted((a, b) => rank(a) - rank(b))
}

export const pathForFlow = (flow: AllAuthFlow, authenticatorType?: string) => {
  // provider_redirect is an external OAuth redirect, not a Nuxt page.
  // Return null so navigateToPendingFlow skips navigation.
  if (flow.id === Flows.PROVIDER_REDIRECT) return null
  // A flow with a step of its own once it is under way (`<id>:pending`)
  // resumes there; the same flow listed without `is_pending` is its first step.
  const flowKey = flow.types && flow.types.length
    ? `${flow.id}:${authenticatorType ?? pickPreferredAuthenticatorType(flow.types)}`
    : flow.is_pending ? `${flow.id}:pending` : flow.id
  const path = Flow2path[flowKey] ?? Flow2path[flow.id]
  if (!path) {
    throw new Error(`Unknown path for flow: ${flow.id}`)
  }
  return path
}

/** The flows an answer lists: only a 401 or a 410 has any. */
export const flowsOf = (
  response: AllAuthResponse | AllAuthResponseError,
): readonly AllAuthFlow[] => 'data' in response && 'flows' in response.data && response.data.flows ? response.data.flows : []

export const getPendingFlows = (
  response: AllAuthResponse | AllAuthResponseError,
): AllAuthFlow[] => flowsOf(response).filter(flow => flow.is_pending)

export const getPendingFlow = (
  response: AllAuthResponse | AllAuthResponseError,
): AllAuthFlow | null => {
  const pendingFlows = getPendingFlows(response)
  return pendingFlows[0] ?? null
}

export const pathForPendingFlow = (
  response: AllAuthResponse | AllAuthResponseError,
) => {
  const pendingFlow = getPendingFlow(response)
  return pendingFlow ? pathForFlow(pendingFlow) : null
}

// The allauth payload is `{ status, data: { flows }, meta }`. The Nuxt proxy
// re-throws Django's body via `createError({ data: payload })`, so the thrown
// `$fetch` error exposes it at `error.data.data` — `error.data` is Nitro's
// wrapper (`{ statusCode, statusMessage, data: payload }`), which carries
// `statusCode`, NOT `status`. Pull the real payload out, tolerating a path
// that exposes it directly at `error.data`.
function isAllAuthPayload(value: unknown): value is AllAuthResponseError {
  return typeof value === 'object' && value !== null
    && 'status' in value && 'data' in value
    && typeof (value as { data?: unknown }).data === 'object'
}

export function extractAllAuthError(
  error: unknown,
): AllAuthResponseError | null {
  if (typeof error !== 'object' || error === null || !('data' in error)) {
    return null
  }
  const wrapper = (error as { data?: unknown }).data
  if (typeof wrapper !== 'object' || wrapper === null) {
    return null
  }
  const nested = (wrapper as { data?: unknown }).data
  if (isAllAuthPayload(nested)) return nested
  if (isAllAuthPayload(wrapper)) return wrapper
  return null
}

// A 401 carrying a *pending* flow is allauth's "advance to the next step"
// signal — login-by-code: code sent → confirm; password OK but 2FA on →
// mfa_authenticate — NOT a failure. But `$fetch` surfaces every 401 as a
// throw, so form submit handlers must inspect the error themselves and
// route to the pending flow. (The global `auth:change` hook attempts this
// too, but navigating from deep inside the fetch-error interceptor is
// unreliable; doing it from the form's own context is not.) Returns the
// target route name for `useLocalePath`, or null when there is no
// actionable pending flow (i.e. a genuine error the caller should surface).
export function pendingFlowRouteNameFromError(error: unknown) {
  const authData = extractAllAuthError(error)
  if (!authData) return null
  const pendingFlow = getPendingFlow(authData)
  if (!pendingFlow) return null
  try {
    return pathForFlow(pendingFlow)
  }
  catch {
    log.warn({ tag: 'auth', message: 'Pending flow has no known route', flow: pendingFlow.id })
    return null
  }
}

// A pending-flow 4xx from allauth means "advance to the next step" (2FA after a
// correct password or code, confirm after a code request) — not a failure.
// Report whether the flow advanced so a form can suppress its error message,
// and navigate if needed. Callers MUST pass `fromPath` (their page's path,
// captured at setup): ofetch awaits the `auth:change` interceptor before
// rejecting, so the global hook has usually ALREADY navigated to the pending
// flow by the time a form's catch runs — comparing against the live route
// would misread that fresh advance as a same-route retry. Against `fromPath`,
// a pending flow mapping back to the form's own page is a genuine retry on the
// *same* step, which the caller must still surface as an error.
export async function tryAdvanceToPendingFlow(
  error: unknown,
  opts: { fromPath?: string } = {},
): Promise<boolean> {
  const routeName = pendingFlowRouteNameFromError(error)
  if (!routeName) return false
  const localePath = useLocalePath()
  const router = useRouter()
  const target = localePath(routeName)
  const fromPath = opts.fromPath ?? router.currentRoute.value.path
  if (fromPath === target) return false
  if (router.currentRoute.value.path === target) {
    // The auth:change hook already landed us on the flow page — nothing to
    // navigate, but this IS an advance, not an error.
    log.info({ tag: 'auth', message: 'Pending flow already reached via auth:change hook', route: routeName })
    return true
  }
  const safeNext = returnPath(router.currentRoute.value.query.next)
  log.info({ tag: 'auth', message: 'Advancing to pending flow', route: routeName })
  await navigateTo({ path: target, query: safeNext ? { next: safeNext } : undefined })
  return true
}

/**
 * `value` as a path on this site, normalised the way the browser will
 * follow it, or undefined when it would leave the site — the open
 * redirect guard for `?next=`.
 *
 * Parsed with the WHATWG URL parser (`siteUrl`), not matched by prefix: the browser
 * drops tabs and newlines and reads `\` as `/` before it finds the host,
 * so `/\t/evil.com` passed a prefix check and still went to evil.com.
 * Only a root-relative path qualifies — `account` would resolve against
 * whatever page is open — and callers navigate to the RETURNED path, so
 * the check and the navigation cannot disagree. That path must not start
 * with `//` either: dot segments collapse at the root, so `/..//evil.com`
 * parses as a same-site `//evil.com`, which a browser reads as a host.
 */
export function safeRelativePath(value: string | undefined): string | undefined {
  if (!value?.trimStart().startsWith('/')) return undefined
  const url = siteUrl(value)
  if (!url || url.origin !== SAME_SITE || url.pathname.startsWith('//')) return undefined
  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * Where to bring the shopper back to, from a `next` the address carries:
 * a path of this site (`safeRelativePath`), and never a sign-in, sign-up
 * or re-authentication page, which would send them back to the form
 * (`isAuthPagePath`). Every reader of `next` goes through it.
 */
export function returnPath(value: unknown): string | undefined {
  const path = safeRelativePath(typeof value === 'string' ? value : undefined)
  if (!path) return undefined
  return isAuthPagePath(parsePath(path).pathname) ? undefined : path
}

/**
 * The destination a sign-in started on `route` carries (`next`), by the
 * page's `signInReturn` (its `definePageMeta`): the page's path; its path
 * and query where the page says its query is view state worth keeping
 * (`'path-and-query'`: the listing's sort, filters and page, a search);
 * none where its path is a one-time token (`'nowhere'`). Deny by default:
 * a query can hold a payment session, an order code or a token
 * (`/checkout/success/<uuid>?session_id=…`), and `next` lands in the
 * sign-in page's address, so in its history, logs and `Referer`. Every
 * writer of `next` goes through it.
 */
export function returnTarget(route: { path: string, fullPath: string, meta: { signInReturn?: 'path-and-query' | 'nowhere' } }): string | undefined {
  if (route.meta.signInReturn === 'nowhere') return undefined
  if (route.meta.signInReturn !== 'path-and-query') return route.path
  const { pathname, search } = parsePath(route.fullPath)
  return `${pathname}${search}`
}

/**
 * Before a sign-in started from the page `router` is on (the sign-in sheet
 * over an article), writes where it comes back to (`returnTarget`) into the
 * page's address as `next`, beside the page's own query, so the page under
 * the sheet stays as it is (a list keeps its page and filters). A `next`
 * already there is kept. On the sign-in page itself the guard drops it again
 * (`returnPath`). Every way of signing in calls it first.
 */
export async function rememberSignInReturn(router: Router): Promise<void> {
  const current = router.currentRoute.value
  const back = returnTarget(current)
  if (!current.query.next && back) {
    await router.replace({ query: { ...current.query, next: back } })
  }
}

/**
 * The ways to confirm it is the shopper, in the order the shopper is sent
 * to the first one the account has: the password, a second factor, then a
 * code mailed to a verified address. One already under way (a code sent)
 * comes first.
 */
const REAUTHENTICATION_FLOW_ORDER = [
  Flows.REAUTHENTICATE,
  Flows.MFA_REAUTHENTICATE,
  Flows.REAUTHENTICATE_BY_CODE,
] as const

/**
 * The page for the first way to confirm it is the shopper among the flows
 * of allauth's 401, or null when it lists none the storefront has a page for.
 */
export const reauthenticationPath = (flows: readonly AllAuthFlow[]) => {
  const pending = flows.find(flow => flow.is_pending)
  const offered = REAUTHENTICATION_FLOW_ORDER
    .map(id => flows.find(candidate => candidate.id === id))
    .filter(flow => flow !== undefined)
  for (const flow of pending ? [pending, ...offered] : offered) {
    const path = pageOfFlow(flow)
    if (path) return path
  }
  return null
}

/** `pathForFlow`, or null for a flow (or a second factor) a later allauth release added and no page draws yet. */
function pageOfFlow(flow: AllAuthFlow) {
  try {
    return pathForFlow(flow)
  }
  catch {
    log.warn({ tag: 'auth', message: 'Reauthentication flow has no known route', flow: flow.id })
    return null
  }
}

/**
 * Django's own refusal for want of a recent confirmation (403
 * `reauthentication_required` with allauth's `flows`,
 * `ReauthenticationRequired`; the account deletion's) as the answer
 * allauth gives to the same need, so it goes through `auth:change` like
 * allauth's own 401: the auth plugin sends the shopper to confirm it is
 * them, the confirmation pages accept the visit, and a confirmation brings
 * the shopper back. Null for any other error, or one that lists no way the
 * storefront has a page for.
 */
export function reauthenticationRequiredFrom(error: unknown): AllAuthAuthenticationResponse | null {
  const refusal = zReauthenticationRequired.safeParse(apiErrorBodyOf(error))
  if (!refusal.success || refusal.data.code !== 'reauthentication_required') return null
  const flows = (refusal.data.flows ?? []).flatMap((flow) => {
    const known = zAllAuthFlow.safeParse(flow)
    return known.success ? [known.data] : []
  })
  if (!reauthenticationPath(flows)) return null
  return { status: 401, data: { flows }, meta: { is_authenticated: true } }
}

export const navigateToPendingFlow = async (
  response: AllAuthResponse | AllAuthResponseError,
) => {
  const nuxtApp = useNuxtApp()
  const localePath = useLocalePath()
  let path: ReturnType<typeof pathForPendingFlow>
  try {
    path = pathForPendingFlow(response)
  }
  catch {
    // A pending flow from a later allauth release has no page yet.
    log.warn({ tag: 'auth', message: 'Pending flow has no known route', flow: getPendingFlow(response)?.id })
    return
  }
  log.info({ tag: 'auth', message: 'Navigating to pending flow', path })
  if (path) {
    const safeNext = returnPath(useRouter().currentRoute.value.query.next)
    const url = withQuery(localePath(path), { next: safeNext })
    log.info({ tag: 'auth', message: 'Navigating to URL', url })
    return nuxtApp.runWithContext(() => navigateTo(url))
  }
  else {
    log.warn('auth', 'No pending flow to navigate to')
  }
}

export function isAllAuthResponseSuccess(response: AllAuthResponse | AllAuthResponseError): response is AllAuthResponse {
  return response.status === 200
}
