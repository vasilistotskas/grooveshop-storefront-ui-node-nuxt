/**
 * What the shopper is told about a failed `/api` call, and what a form can
 * mark inline, from whatever the call rejected with.
 *
 * Django's error body is the source (`docs/error-contract.md` in the Django
 * repo): `detail` or the field keys, a stable `code`, and for validation
 * `fields` (`{ field: [{ message, code }] }`, nested like the serializer).
 * That body is `error.data`, whichever route was called (allauth's flows
 * wrap theirs, see `apiErrorBodyOf`).
 *
 * Text, in priority: an i18n entry for the code (`errors.codes.<code>`),
 * then Django's own message (already in the page's language), then a
 * generic line, which is "something went wrong on our side" for a 5xx or
 * a call that got no answer and "not accepted" otherwise. Never
 * `error.message` or `statusText`: those are English transport text.
 *
 * A write that ends in 504 is one we stopped waiting for
 * (`server/utils/djangoLimits.ts`): Django may well have done it. So it is told
 * as still being checked, whatever headline the caller has for a failure. A
 * question sent as a POST (`READS_BY_POST`) did nothing at Django, and is told so.
 */
export interface DescribedFieldError {
  /** The form field path, dotted for nested serializers (`items.1.quantity`). */
  name: string
  message: string
  code?: string
}

export interface DescribedApiError {
  /** The headline: what the action was, from the caller; the generic error title otherwise. */
  title: string
  /** The reason, in the page's language. Never empty. */
  description: string
  /** Django's stable code: `code`, else `reason` / `error.type`, else the first allauth error's. */
  code?: string
  /** The per-field errors, for `UForm.setErrors`. Empty when the body names no field. */
  fieldErrors: DescribedFieldError[]
  /** The id of the failed request, to quote to support (`x-request-id`). */
  requestId?: string
  status?: number
  /** Whether the server (or the network) failed, as opposed to refusing the request. */
  serverFault: boolean
  /** A write whose answer we stopped waiting for: it may have gone through. */
  unanswered?: true
}

export interface DescribeApiErrorOptions {
  /** The action's headline («Η κριτική δεν δημιουργήθηκε»). */
  title?: string
  /**
   * A reason the component knows better than Django's message: a typed
   * refusal that comes with what to do next. It outranks Django's sentence
   * but not the text mapped to the code.
   */
  reason?: string
  /** What to say when the body explains nothing; replaces the generic line. */
  fallback?: string
  /** The call only opens a payment page, so one that got no answer paid nothing and is simply tried again. */
  opensPayment?: boolean
}

export interface ApiErrorI18n {
  t: (key: string, params?: Record<string, unknown>) => string
  te: (key: string) => boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const stringOf = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value : undefined

/** The status of a failed call: ofetch's, a thrown route error's, or the response's. */
export function statusOf(error: unknown): number | undefined {
  if (!isRecord(error)) return undefined
  if (typeof error.status === 'number') return error.status
  const response = error.response
  return isRecord(response) && typeof response.status === 'number' ? response.status : undefined
}

/** The app's `/api` calls that are a POST only because what they ask does not fit an address: they order and change nothing. */
const READS_BY_POST = /\/(?:cart\/quote|giftcard\/check|withdrawal\/lookup|address-validation|favourites-by-products|liked-comments|liked-posts|builder\/preview|publish\/check)$/

const isGet = (method: unknown) => typeof method !== 'string' || ['GET', 'HEAD'].includes(method.toUpperCase())

/** Whether a call to `/api` only reads, sent as a GET or as a POST (`READS_BY_POST`): asked twice, it does nothing twice. */
export function isReadCall(request: unknown, method: unknown): boolean {
  return isGet(method) || (typeof request === 'string' && READS_BY_POST.test(request.split('?')[0]!))
}

/**
 * What a call that ended because its time was up was: a `read` sent as a POST,
 * or a `write`; undefined for any other failure, and for a GET, whose caller says
 * what could not be shown. ofetch's error names its request; `useApi` wraps that
 * error as the `cause` of its own.
 */
function leftUnanswered(error: unknown): 'read' | 'write' | undefined {
  if (statusOf(error) !== 504 || !isRecord(error)) return undefined
  const call = isRecord(error.options) ? error : error.cause
  if (!isRecord(call) || !isRecord(call.options)) return undefined
  const { method } = call.options
  if (isGet(method)) return undefined
  return isReadCall(call.request, method) ? 'read' : 'write'
}

/**
 * Whether Django said no to what was asked FOR: there is no such thing, or it is
 * not this visitor's. For a page that asks for a record; whether a change that
 * failed was made is another question (`openAfter`). Any other failure says nothing about what was asked
 * for: no answer, a 5xx, too many requests (429), an answer we could not read
 * (`UNREADABLE_ANSWER`), a session replaced while the call was out (`SESSION_REPLACED`).
 */
export function wasRefused(error: unknown): boolean {
  const status = statusOf(error)
  return status !== undefined && status >= 400 && status < 500 && ![UNREADABLE_ANSWER, SESSION_REPLACED, 429].includes(status)
}

/**
 * What is open of a change once a send of it failed: what was kept to send the same
 * again (a key, a hold on the page) stays while Django may have made it, and is let
 * go (`null`) when it did not. It says nothing of the shopper's sign-in, nor of a
 * record (`wasRefused`).
 *
 * - `sent`, this send, after no answer at all, a 5xx, one we could not read
 *   (`UNREADABLE_ANSWER`), and the 409 that says the same key is still being answered.
 * - `before`, what was open before this send, after a refusal of the token (a 401, or
 *   `SESSION_REPLACED`): it comes before Django looks at the change or its key, so
 *   an earlier send that was not answered is as unknown as it was.
 * - Nothing after any other 4xx: Django looked at it and did nothing.
 */
export function openAfter<Attempt>(error: unknown, { before, sent }: { before: Attempt | null, sent: Attempt }): Attempt | null {
  const status = statusOf(error)
  if (status === 401 || status === SESSION_REPLACED) return before
  if (status === undefined || status >= 500 || status === UNREADABLE_ANSWER) return sent
  return apiErrorBodyOf(error)?.code === IDEMPOTENCY_IN_FLIGHT ? sent : null
}

/**
 * The body of a failed call: `error.data`. Every `/api` route forwards
 * Django's body as it came (`handleError`), so a component never knows
 * which route it called. The one exception is allauth's flows, which answer
 * `{ statusCode, statusMessage, data: <allauth body> }` (`forwardAllAuthFlow`,
 * `handleAllAuthError`): the wrapper's numeric `statusCode` beside an
 * allauth body's numeric `status`, which no Django body has, so a Django body
 * that merely holds a `data` object is never mistaken for it. A string body
 * (an error page, a text echo) is no body.
 */
export function apiErrorBodyOf(error: unknown): Record<string, unknown> | undefined {
  if (!isRecord(error)) return undefined
  const data = error.data
  if (!isRecord(data)) return undefined
  const allAuthBody = data.data
  if (typeof data.statusCode === 'number' && isRecord(allAuthBody) && typeof allAuthBody.status === 'number') return allAuthBody
  return data
}

function fieldLeaves(value: unknown, path: string[], out: DescribedFieldError[]): void {
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isRecord(item) && typeof item.message === 'string') {
        out.push({ name: path.join('.'), message: item.message, ...(stringOf(item.code) ? { code: String(item.code) } : {}) })
      }
      else if (isRecord(item) || Array.isArray(item)) {
        fieldLeaves(item, path, out)
      }
    }
    return
  }
  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) fieldLeaves(child, [...path, key], out)
  }
}

/** Keys of a legacy DRF body that are not field names. */
const NON_FIELD_KEYS = new Set(['detail', 'code', 'fields', 'reason', 'error', 'nonFieldErrors', 'status'])

/**
 * The per-field errors of a Django error body (`error.data`), the one
 * reading every caller shares: `fields` (`{ field: [{ message, code }] }`,
 * which every validation error carries), allauth's `errors`, or a body from
 * before `fields`. Django's field keys sit beside `code` and `fields` in its
 * body, so the body itself is never a plain `{ field: string[] }` map. Empty
 * for anything that is not a body or names no field.
 */
export function apiFieldErrorsOf(body: unknown): DescribedFieldError[] {
  if (!isRecord(body)) return []
  const out: DescribedFieldError[] = []
  if (isRecord(body.fields)) {
    fieldLeaves(body.fields, [], out)
    return out
  }
  // allauth: `errors: [{ code, message, param }]`.
  if (Array.isArray(body.errors)) {
    for (const entry of body.errors) {
      if (isRecord(entry) && typeof entry.param === 'string' && typeof entry.message === 'string') {
        out.push({ name: entry.param, message: entry.message, ...(stringOf(entry.code) ? { code: String(entry.code) } : {}) })
      }
    }
    return out
  }
  // A body from before `fields`: `{ field: ['message'] }`.
  for (const [key, value] of Object.entries(body)) {
    if (NON_FIELD_KEYS.has(key) || !Array.isArray(value)) continue
    for (const message of value) {
      if (typeof message === 'string') out.push({ name: key, message })
    }
  }
  return out
}

function codeOf(body: Record<string, unknown>): string | undefined {
  const own = stringOf(body.code) ?? stringOf(body.reason)
  if (own) return own
  if (isRecord(body.error)) return stringOf(body.error.type)
  if (Array.isArray(body.errors) && isRecord(body.errors[0])) return stringOf(body.errors[0].code)
  return undefined
}

/** Django's own sentence for the failure, whichever key carried it. */
function messageOf(body: Record<string, unknown>, fieldErrors: DescribedFieldError[]): string | undefined {
  const detail = stringOf(body.detail)
  if (detail) return detail
  const nonField = body.nonFieldErrors
  if (Array.isArray(nonField) && nonField.some(item => typeof item === 'string')) {
    return nonField.filter(item => typeof item === 'string').join(' ')
  }
  if (Array.isArray(body.errors) && isRecord(body.errors[0]) && !fieldErrors.length) {
    return stringOf(body.errors[0].message)
  }
  return fieldErrors[0]?.message
}

export function describeApiErrorWith(
  error: unknown,
  { t, te }: ApiErrorI18n,
  options: DescribeApiErrorOptions = {},
): DescribedApiError {
  const status = statusOf(error)
  const body = apiErrorBodyOf(error)
  const code = body ? codeOf(body) : undefined
  const mapped = (c: string | undefined) => (c && te(`errors.codes.${c}`) ? t(`errors.codes.${c}`) : undefined)

  const rawFieldErrors = apiFieldErrorsOf(body)
  const fieldErrors = rawFieldErrors.map(entry => ({ ...entry, message: mapped(entry.code) ?? entry.message }))

  // A call with no answer has no status; a 5xx is ours to fix, not the shopper's.
  const serverFault = status === undefined || status >= 500
  const generic = serverFault ? t('error.server') : t('error.rejected')
  const rateLimited = status === 429 ? t('error.rate_limited') : undefined

  const call = leftUnanswered(error)
  const unanswered = call === 'write'
  const timedOut = call
    && t(call === 'read' ? 'error.unanswered.read' : options.opensPayment ? 'error.unanswered.payment_page' : 'error.unanswered.description')

  const description = timedOut
    ?? mapped(code)
    ?? options.reason
    ?? (body ? messageOf(body, fieldErrors) : undefined)
    ?? options.fallback
    ?? rateLimited
    ?? generic

  const requestId = requestIdOf(error) ?? (isRecord(error) ? stringOf(error.requestId) : undefined)
  return {
    title: unanswered ? t('error.unanswered.title') : options.title ?? t('error.default'),
    description,
    ...(code ? { code } : {}),
    fieldErrors,
    ...(requestId ? { requestId } : {}),
    ...(status !== undefined ? { status } : {}),
    serverFault,
    ...(unanswered ? { unanswered } : {}),
  }
}

/** `describeApiErrorWith` in the page's language. */
export function describeApiError(error: unknown, options: DescribeApiErrorOptions = {}): DescribedApiError {
  const { t, te } = useNuxtApp().$i18n
  return describeApiErrorWith(error, { t: (key, params) => t(key, params ?? {}), te: key => te(key) }, options)
}

/** Whether a call was ended by us (`AbortController.abort()`), so there is nothing to tell. ofetch rejects with an error of its own, the browser's as its `cause`. */
export function isAborted(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const { name, cause } = error as { name?: unknown, cause?: unknown }
  return name === 'AbortError' || isAborted(cause)
}
