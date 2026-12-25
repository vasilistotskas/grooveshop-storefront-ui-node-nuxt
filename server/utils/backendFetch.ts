/**
 * The fetcher for every call to Django.
 *
 * It adds the forwarded headers Django needs to answer as the right
 * store, without redirecting inside the cluster:
 *
 * - `X-Forwarded-Proto: https` — prevents `SECURE_SSL_REDIRECT=True` from
 *   issuing a 301 to the public HTTPS URL, which exits the cluster and
 *   meets Cloudflare's challenge.
 * - `X-Forwarded-Host` — the store the call is for, so Django's
 *   `TenantMainMiddleware` picks its schema and absolute URLs (paginated
 *   `next` links) name the public host.
 * - `X-Language` — the language Django renders the response and any
 *   email in.
 * - the visitor's identity (`X-Real-IP`, `X-Origin-Verify`, `User-Agent`,
 *   `X-Forwarded-For`) from `clientIdentityHeaders()` and the request's
 *   `X-Correlation-ID`, so Django's per-caller throttles see the caller
 *   rather than this pod.
 *
 * A header the call sets itself (the allauth routes pass `createHeaders`)
 * wins over these. Beside them every call proves it is this server's
 * (`storefrontProofHeaders`), which no caller sets, and follows no
 * redirect. All of it goes to Django only: `isInternalBackendUrl` keeps
 * the secrets off any other host.
 *
 * Every call has a time limit, by what it is (`djangoLimits.ts`): a read a
 * short one its retry counts against, a write a long one and no retry. A
 * call whose time is up fails with 504, which nobody asks again for, so the
 * page goes on with its fallback.
 *
 * Nitro's global `$fetch` is not used on the server: Nitro v3 drops it,
 * and patching it is what made a store's identity depend on whether a
 * request context happened to be bound. Every call names its request, or
 * the store and language a cached function was keyed by.
 */
import { $fetch } from 'ofetch'
import type { $Fetch, FetchOptions } from 'ofetch'
import { getRequestHeader, useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { clientIdentityHeaders } from './clientIdentity'

/** The origin of `url`, or undefined for one that is not absolute. */
function originOf(url: string): string | undefined {
  try {
    return new URL(url).origin
  }
  catch {
    return undefined
  }
}

/**
 * Whether `url` is a call to Django — the one test for which requests
 * carry the forwarded headers and the visitor's identity, including
 * `X-Origin-Verify`, the edge secret Django trusts.
 *
 * Its ORIGIN must be one of the configured backend origins
 * (`NUXT_DJANGO_URL`, `NUXT_API_BASE_URL`). A prefix test passed
 * `http://backend.test.evil.example` and `http://backend.test@evil.example`
 * (userinfo; the host is evil.example) for `http://backend.test`. A URL
 * that does not parse, a relative one, or one checked with no backend
 * configured is not internal: the secret goes nowhere it was not meant
 * for. `startup-validation` refuses to boot without both origins.
 */
export function isInternalBackendUrl(
  url: string,
  config: ReturnType<typeof useRuntimeConfig> = useRuntimeConfig(),
): boolean {
  const origin = originOf(url)
  if (!origin) return false
  return [config.djangoUrl, config.apiBaseUrl].some(
    base => typeof base === 'string' && originOf(base) === origin,
  )
}

/**
 * The proof that a call is this server's: the secret Django and the
 * storefront share (`NUXT_CACHE_PURGE_TOKEN`), which Django reads as
 * `is_storefront_caller` (its `tenant/internal.py`); none where no secret is
 * configured. Only for a request to Django: `backendFetchFor` adds it, and
 * the routes that pipe an upload there (`proxyRequest`, which it cannot
 * reach) pass it themselves.
 */
export function storefrontProofHeaders(): Record<string, string> {
  const token = useRuntimeConfig().cachePurgeToken
  return typeof token === 'string' && token ? { 'X-Internal-Token': token } : {}
}

export interface BackendCall {
  /** The store the call is for, as `tenantHostOf` names it: `X-Forwarded-Host`. */
  tenantHost: string
  /** The language Django answers in: `X-Language`. */
  locale?: string
  /** Further headers every call carries: the visitor's identity, the correlation id. */
  headers?: Record<string, string>
}

const GATEWAY_TIMEOUT = 504

/** The signals of `limitTime`: ofetch hands the first try's to its retry, which then has only the time left. */
const timeLimits = new WeakSet<AbortSignal>()

/** The signal that ends a call to Django when its time is up. */
function limitTime(limit: number, signal: FetchOptions['signal']): AbortSignal {
  if (signal && timeLimits.has(signal)) return signal
  const ends = AbortSignal.timeout(limit)
  const limited = signal ? AbortSignal.any([signal, ends]) : ends
  timeLimits.add(limited)
  return limited
}

/**
 * `fetch`, answering 504 for a call to Django whose time was up, whether its
 * headers never came or its body stopped half way (which is why the body is
 * read here: ofetch would throw that one as it is, past every hook). The log
 * names the call that was slow, by its path: a query can hold an order's key.
 */
function timedFetch(tenantHost: string): typeof fetch {
  return async (input, init) => {
    const signal = init?.signal
    if (!signal || !timeLimits.has(signal)) return fetch(input, init)
    const path = new URL(input instanceof Request ? input.url : input).pathname
    if (isRead(init.method, path) && renderTimeIsUp()) return new Response(null, { status: GATEWAY_TIMEOUT, statusText: PAGE_OUT_OF_TIME })
    const startedAt = Date.now()
    try {
      const response = await fetch(input, init)
      return new Response(response.body && await response.arrayBuffer(), response)
    }
    catch (error) {
      if (!signal.aborted || signal.reason?.name !== 'TimeoutError') throw error
      log.warn({
        action: 'django:timeout',
        method: init.method ?? 'GET',
        path,
        waitedMs: Date.now() - startedAt,
        store: tenantHost,
      })
      return new Response(null, { status: GATEWAY_TIMEOUT, statusText: 'Gateway Timeout' })
    }
  }
}

/**
 * A fetcher for Django calls made on behalf of `call`'s store: what a
 * cached function uses, since it has no request, only the store and
 * language it is keyed by.
 */
export function backendFetchFor({ tenantHost, locale, headers = {} }: BackendCall): $Fetch {
  const forwarded: Record<string, string> = {
    'X-Forwarded-Proto': 'https',
    'X-Forwarded-Host': tenantHost,
    ...(locale ? { 'X-Language': locale } : {}),
    ...headers,
  }
  return $fetch.create({
    onRequest({ request, options }) {
      const url = typeof request === 'string' ? request : request.url
      if (!isInternalBackendUrl(url)) return
      const merged = new Headers(options.headers)
      for (const [name, value] of Object.entries(forwarded)) {
        if (!merged.has(name)) merged.set(name, value)
      }
      for (const [name, value] of Object.entries(storefrontProofHeaders())) merged.set(name, value)
      options.headers = merged
      // Django answers none of these calls with a redirect, and one followed
      // would take the headers above to wherever it points.
      options.redirect = 'error'
      const reads = isRead(options.method, url)
      const limit = options.timeout ?? (reads ? READ_LIMIT_MS : WRITE_LIMIT_MS)
      options.dispatcher = reads && limit <= READ_LIMIT_MS ? pageReadAgent : djangoAgent
      options.signal = limitTime(limit, options.signal)
    },
    onResponseError({ response, options }) {
      // A retry helps after a dropped connection, not with a Django that just let the time run out.
      if (response.status === GATEWAY_TIMEOUT) options.retry = false
    },
  }, { fetch: timedFetch(tenantHost) })
}

/**
 * The id that ties this request to the Django calls it makes: the
 * caller's `X-Correlation-ID` when it sent one, else evlog's `requestId`
 * for this request. Browsers never send the header, so forwarding only
 * an inbound value left Django minting a fresh id per call and no
 * storefront request could be followed into Django's logs.
 */
function correlationIdOf(event: RequestEvent): string | undefined {
  const inbound = getRequestHeader(event, 'x-correlation-id')
  if (inbound) return inbound
  const requestId = event.context.log?.getContext().requestId
  return typeof requestId === 'string' && requestId ? requestId : undefined
}

/** A fetcher for Django calls made while answering `event`. */
export function useBackendFetch(event: RequestEvent): $Fetch {
  const correlationId = correlationIdOf(event)
  return backendFetchFor({
    tenantHost: requestTenantHost(event),
    locale: requestLocale(event),
    headers: {
      ...clientIdentityHeaders(event),
      ...(correlationId ? { 'X-Correlation-ID': correlationId } : {}),
    },
  })
}
