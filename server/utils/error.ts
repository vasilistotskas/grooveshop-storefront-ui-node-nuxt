import { ZodError } from 'zod'
import type { ZodType } from 'zod'
import { FetchError } from 'ofetch'
import { createError, isNuxtError, setResponseStatus } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

export function isAllAuthError(error: unknown): error is AllAuthError {
  if (typeof error !== 'object' || error === null || !('data' in error)) {
    return false
  }

  return isBadResponseError(error) || isNotAuthenticatedResponseError(error)
    || isInvalidSessionResponseError(error) || isForbiddenResponseError(error)
    || isNotFoundResponseError(error) || isConflictResponseError(error)
    || isTooManyRequestsResponseError(error)
}

/** A validation issue as Standard Schema reports it: what `nuxt/server`'s validators put in `data.issues`. */
interface ValidationIssue {
  message: string
  path?: ReadonlyArray<PropertyKey | { key: PropertyKey }>
  code?: string
}

// A drifted RESPONSE: `parseDataAs` wraps the ZodError in its error's
// `data`. A bare ZodError is a route calling `schema.parse` by hand.
function zodErrorOf(error: unknown): ZodError | undefined {
  if (error instanceof ZodError) return error
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = (error as { data: unknown }).data
    if (data instanceof ZodError) return data
  }
  return undefined
}

// A malformed REQUEST: `getValidatedQuery`/`readValidatedBody` and
// `parseRouterParams` reject it as a 400 whose `data.issues` lists what
// failed.
function requestIssuesOf(error: unknown): readonly ValidationIssue[] | undefined {
  if (!isNuxtError(error) || isResponseContractError(error)) return undefined
  const data: unknown = error.data
  if (typeof data !== 'object' || data === null || !('issues' in data)) return undefined
  return Array.isArray(data.issues) ? data.issues : undefined
}

// Which route failed, without echoing what was sent: a validation failure
// is exactly the case where the query string is user- or
// attacker-supplied, so only the path survives.
function failingRoute(event: RequestEvent): { method: string, route: string } {
  return { method: event.req.method, route: event.url.pathname }
}

// Field, rule and reason — never the value. Zod's own messages describe the
// constraint ("Invalid string: must match pattern /^-?\d+$/"), while an
// issue's `received`/`values`/`input` can carry the payload itself, which
// for a drifted RESPONSE would be customer data.
//
// `String()` on every segment rather than a bare `join`: a path is typed
// `PropertyKey[]`, and `Array.prototype.join` coerces via ToString, which
// THROWS on a symbol. A symbol key is rare, but the throw would happen
// inside the error handler — turning a 400 into an unhandled 500 and
// losing the log line that explains it. `String(symbol)` is the one
// conversion the spec allows.
function issueDigest(issues: readonly ValidationIssue[]) {
  return issues.map(issue => ({
    path: (issue.path ?? []).map(segment => String(typeof segment === 'object' ? segment.key : segment)).join('.'),
    code: issue.code,
    message: issue.message,
  }))
}

/**
 * nginx's "Client Closed Request": the client went away before it was
 * answered. Nothing was sent back (there is no one to read it); the status
 * is for the logs, a 4xx, so the request's wide event is a warning
 * (`evlog-client-error-level.ts`) and not a server fault.
 */
export const CLIENT_CLOSED_REQUEST = 499
export const CLIENT_CLOSED_REQUEST_TEXT = 'Client Closed Request'

/** Node's error for a request body cut off by its client: `Error('aborted')`, `code: 'ECONNRESET'`. */
function isAbortedRequestBody(value: unknown): boolean {
  return value instanceof Error
    && !(value instanceof FetchError)
    && (value as { code?: unknown }).code === 'ECONNRESET'
    && value.message === 'aborted'
}

/**
 * Whether `error` is the CLIENT going away mid-request, not a server fault.
 * A route reading the body (`readValidatedBody` → `event.req.text()`) of a
 * request whose connection closes mid-body gets Node's `Error('aborted')`
 * with `code: 'ECONNRESET'` from the body stream (reproduced 2026-11-13: a
 * POST whose client closed the socket after half its body). On staging an
 * editor tab closing mid-heartbeat answered `POST /api/builder/presence` and
 * `/api/builder/preview` with 500s, logged as errors, that never reached
 * Django, and the promote's smoke counted them as server faults.
 *
 * The error itself, or as the `cause` of the error Nitro wraps an unhandled
 * throw in. A failed upstream call is never this: a `FetchError` is no client
 * abort whatever its cause, and Django's response cut off mid-body reaches us
 * as undici's own unwrapped `TypeError('terminated')`, which has neither the
 * message nor the code. Both stay a 5xx, as does any other `ECONNRESET` (a
 * store, a socket).
 */
export function isClientAbort(error: unknown): boolean {
  if (!(error instanceof Error) || error instanceof FetchError) return false
  return isAbortedRequestBody(error) || isAbortedRequestBody(error.cause)
}

/**
 * Throw `error` as the response, mapped: a client that went away, a
 * malformed request, a drifted response, an upstream failure, anything else. The error handler of Nitro
 * puts a thrown error's `data` one level down (`error.data.data`), so this
 * is the path for failures that carry no body worth forwarding, and for the
 * allauth flows, whose client reads that wrapper.
 */
function rejectError(
  event: RequestEvent,
  error: unknown,
): never {
  if (isClientAbort(error)) {
    // The client closed the request: nothing went wrong here, and there is
    // no one to answer. A warning naming the route, never an error.
    log.warn({ action: 'request:aborted', ...failingRoute(event) })
    throw createError({ status: CLIENT_CLOSED_REQUEST, statusText: CLIENT_CLOSED_REQUEST_TEXT })
  }
  const requestIssues = requestIssuesOf(error)
  if (requestIssues) {
    // The REQUEST is wrong — client behaviour, the same call the
    // FetchError and HTTP-error branches below make for 4xx, and in
    // practice almost all of it is bots: a WordPress scanner sending
    // `?page=gravitysmtp-settings` produced every one of these in the 48h
    // to 2026-09-08. Logged once, here: falling through would report the
    // same failure a second time under `action: 'h3'`.
    log.warn({
      action: 'validation:request',
      ...failingRoute(event),
      issues: issueDigest(requestIssues),
    })
    throw error
  }
  const zod = zodErrorOf(error)
  if (zod) {
    // A branded failure is a drifted RESPONSE (see
    // `isResponseContractError`) — our fault, and a 4xx only because
    // `parseDataAs` defaults to 422, so it must never be filed as client
    // behaviour: the non-nullable `weightInfo` contract broke add-to-cart
    // for every zero-weight product and said nothing but "Data parsing
    // failed". A BARE ZodError has no provenance at all — a route calling
    // `schema.parse` by hand, on input or on a payload — so it is
    // reported loudly rather than assumed benign.
    log.error({
      action: 'validation:response',
      ...failingRoute(event),
      issues: issueDigest(zod.issues),
    })
    if (isNuxtError(error)) throw error
    throw createError({
      status: 400,
      statusText: 'Validation error',
      data: { issues: zod.issues },
    })
  }
  if (error instanceof FetchError) {
    // A 4xx from Django is client behaviour (wrong password, spam-filtered
    // form, unknown id) — warn, not error, or it drowns genuine 5xx faults.
    // Same 4xx/5xx split the evlog-client-error-level plugin applies to the
    // request's wide event.
    if (isClientError(error)) {
      log.warn({ action: 'upstream:fetch', error: error.message })
    }
    else {
      log.error({ action: 'upstream:fetch', error: error.message })
    }
    const status = error.status ?? 500
    // Forward upstream Django response bodies (DRF validation errors,
    // allauth detail) only for client errors. 5xx bodies can leak
    // dependency-internal diagnostics (e.g. dj-stripe, allauth) so
    // we drop them and surface a generic message instead.
    // An allauth body carries the session's tokens, which stay on the server.
    const safeData = status < 500 ? withoutAllAuthTokens(error.data) : undefined
    throw createError({
      status,
      statusText: error.statusText ?? error.message,
      data: safeData,
    })
  }
  if (isNuxtError(error)) {
    if (isClientError(error)) {
      log.warn({ action: 'h3', error: error.message })
    }
    else {
      log.error({ action: 'h3', error: error.message })
    }
    throw error
  }
  throw createError({
    status: 500,
    statusText: 'Internal Server Error',
  })
}

/**
 * Answer a failed route. Every server route ends its `catch` with
 * `return handleError(event, error)`, so the client sees ONE shape.
 *
 * An upstream 4xx that carries a body (DRF field errors, `{ detail, code }`,
 * a documented 409) is RETURNED verbatim with Django's status, so the
 * client's `error.data` is exactly Django's body: the `code`, the
 * per-field `fields`, the sentence. (A thrown `createError` would be sent
 * as an envelope with that body one level down, `error.data.data`; Nitro
 * does send a handled error's `data` on an `/api` response, verified on a
 * production build 2026-10-19.) Anything else is thrown through
 * `rejectError`: a 5xx never forwards its body, since it can leak a
 * dependency's diagnostics (dj-stripe, allauth, a stack trace).
 *
 * A 401 for a token that was replaced while the request was out, or that the
 * browser may still send, is no word on the shopper's sign-in: it is thrown as
 * `SESSION_REPLACED`, with when to ask again in `Retry-After` (`sessionJudgedIn`).
 *
 * It resolves to `never` on purpose, although a forwarded body IS
 * returned: the 4xx status makes `$fetch` reject, so the body is never a
 * resolved result and must stay out of the route's success type (typed
 * `undefined` it joined every route's result, `T | undefined`, in every
 * typed `$api` call). Because the type cannot say "returns" the call must
 * be `return handleError(...)`: the source rule
 * `test/unit/source-rules/handle-error-is-returned.spec.ts` fails a bare one.
 */
export async function handleError(event: RequestEvent, error: unknown): Promise<never> {
  const judgedIn = error instanceof FetchError && error.status === 401 ? await sessionJudgedIn(event) : null
  if (judgedIn !== null) {
    event.res.headers.set('Retry-After', String(Math.ceil(judgedIn / 1_000)))
    rejectError(event, createError({ status: SESSION_REPLACED, statusText: 'Session Replaced' }))
  }
  if (
    error instanceof FetchError
    && isClientError(error)
    && error.data !== undefined
  ) {
    log.warn({
      action: 'upstream:fetch',
      error: error.message,
      data: error.data,
    })
    setResponseStatus(event, error.status ?? 400)
    return error.data as never
  }
  rejectError(event, error)
}

/**
 * The `onResponse` of a route that PIPES Django's reply (`proxyRequest`), which
 * `handleError` never sees: a refusal goes through as Django wrote it, but a 5xx
 * body never reaches the browser, so the reply is dropped and the request fails
 * here with its status.
 */
export function refuseUpstreamFault(response: Response): void {
  if (response.status < 500) return
  void response.body?.cancel().catch(() => undefined)
  throw createError({ status: response.status, statusText: 'Upstream error' })
}

// A few routes document a 5xx answer of their own, such as the cancel
// route's 503 ``courier_unreachable``: the courier gave no answer and
// the client tells the shopper to try again later. Such a body is
// returned as it came, like a 4xx, but only when ``schema`` validates
// it, so an arbitrary upstream 5xx body (a stack trace, an internal
// path) still takes the throw path and never reaches the browser.
export async function forwardUpstreamDocumentedError(event: RequestEvent, error: unknown, schema: ZodType): Promise<undefined> {
  if (error instanceof FetchError && error.status !== undefined && error.status >= 500) {
    const documented = schema.safeParse(error.data)
    if (documented.success) {
      log.warn({
        action: 'upstream:fetch',
        error: error.message,
        data: documented.data,
      })
      setResponseStatus(event, error.status)
      return documented.data as undefined
    }
  }
  return handleError(event, error)
}

function pendingFlowOf(error: AllAuthError) {
  const flows = (error.data as { data?: { flows?: Array<{ id: string, is_pending?: boolean }> } }).data?.flows
  return flows?.find(flow => flow.is_pending)
}

// Reconcile the encrypted user session from an allauth error response
// (persist the flow's session/access token, or clear on expiry) and strip the
// internal forwarding headers. Shared by the throw path (handleAllAuthError)
// and the forward path (forwardAllAuthFlow).
async function syncAllAuthSessionFromError(event: RequestEvent, error: unknown) {
  if (!isAllAuthError(error)) {
    log.error({ action: 'auth:unexpected', error })
    return
  }

  const pendingFlow = pendingFlowOf(error)
  // Distinguish a 401 that is really allauth's "advance to next step" signal
  // (login_by_code code sent, mfa pending) from a genuine auth failure.
  log.info({
    tag: 'auth',
    message: `allauth response: status ${error.data.status}`,
    ...(pendingFlow ? { pendingFlow: pendingFlow.id } : {}),
  })

  if (error.data.status === 410) {
    log.info('auth', 'Session expired (410), clearing user session')
    await endUserSession(event, 'expired')
  }
  else if (isNotAuthenticatedResponseError(error) || isInvalidSessionResponseError(error)) {
    const { session_token: sessionToken, access_token: accessToken } = error.data.meta ?? {}
    if (sessionToken || accessToken) {
      await storeAllAuthTokens(event, { sessionToken, accessToken })
    }
    // No tokens in meta means KEEP the stored token, never clear: allauth's
    // expose_session_token only emits meta.session_token when the Django
    // session was modified AND the token CHANGED — an absent token on an
    // app-client response means "keep using the one you sent". Clearing here
    // wiped the pending-flow session mid-2FA (valid login code → 401
    // mfa_authenticate pending WITHOUT a token change → cookie cleared →
    // the WebAuthn options call went out anonymous and instantly 401'd).
    // Session teardown has exactly two owners: the 410 branch above, and
    // session.delete.ts's own finally block on explicit logout.
    else {
      log.info('auth', 'No token change in allauth response, keeping stored session token')
    }
  }

  event.res.headers.delete('X-Session-Token')
  event.res.headers.delete('Authorization')
}

export async function handleAllAuthError(
  event: RequestEvent,
  error: unknown,
) {
  // A request its client closed carries no allauth answer: nothing to
  // reconcile, and not the "unexpected" error the sync would log.
  if (!isClientAbort(error)) await syncAllAuthSessionFromError(event, error)
  rejectError(event, error)
}

// One reason phrase per status an allauth error can carry, keyed by that
// union: a status added to `AllAuthError` fails the build here until it
// has one, instead of going out as a generic "Error".
const HTTP_STATUS_TEXT: Record<NonNullable<AllAuthError['data']['status']>, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  410: 'Gone',
  429: 'Too Many Requests',
}

// allauth 4xx bodies ARE the API contract, not incidental error noise: a 401
// with a *pending* flow means "advance to the next step" (2FA after a correct
// password, confirm after a code request), and a 400 carries the `errors`
// array the client translates into specific toasts (incorrect_code,
// invalid_login, ...). Those payloads travel in `createError`'s `data`, which
// Nitro sends in a thrown error's response only nested one level down, as
// ``error.data.data``. For any allauth 4xx we therefore RETURN the payload
// with the upstream status, mirroring the wrapper shape the client
// reads (`error.data.data === payload`). Only non-allauth errors and 5xx still
// throw via handleAllAuthError. The client-side `auth:change` interceptor only
// reacts to 401/410, so forwarding a 400 cannot trigger navigation.
// Return type is `undefined` on purpose: the client only ever receives this
// body via a thrown $fetch error (the response status is 4xx, so `$fetch`
// rejects) — never as a resolved value — so keeping it out of the handler's
// success type avoids polluting the typed `login()`/`requestLoginCode()`
// return. The object is still emitted at runtime for Nitro to serialize.
export async function forwardAllAuthFlow(event: RequestEvent, error: unknown): Promise<undefined> {
  if (isAllAuthError(error)) {
    const status = error.data.status
    // A 401 WITHOUT a pending flow is allauth's terminal "you are not signed
    // in" state — e.g. the success response of a completed password reset or
    // email verification when auto-login is off. Forwarding it would make the
    // client's 401 interceptor emit a spurious LOGGED_OUT (session-expired
    // toast + navigation) for an anonymous user mid-flow, so only 401s that
    // carry a pending flow are forwarded; the rest keep the throw path.
    const forwardable = typeof status === 'number'
      && status >= 400 && status < 500
      && (status !== 401 || Boolean(pendingFlowOf(error)))
    if (forwardable) {
      await syncAllAuthSessionFromError(event, error)
      setResponseStatus(event, status)
      return {
        statusCode: status,
        statusMessage: HTTP_STATUS_TEXT[status],
        data: withoutAllAuthTokens(error.data),
      } as unknown as undefined
    }
  }
  await handleAllAuthError(event, error)
  return undefined
}
