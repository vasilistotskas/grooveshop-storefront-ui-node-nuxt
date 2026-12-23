/**
 * The Nitro runtime, for source code running in the `unit` project.
 *
 * Every name in `NITRO_SHIM_IMPORTS` (./imports.ts) resolves here when a
 * file under `server/` uses it as an auto-import. Each export mirrors the
 * real implementation's observable behaviour — the source it mirrors is
 * named on it — minus what only a running server has (a build's virtual
 * modules, a Redis connection, a real cache). The deliberate gap is
 * caching itself: the `defineCached*` wrappers run the handler every
 * time and RECORD their options, so a spec asserts the key and the cache
 * settings (`cacheOptionsOf`) rather than Nitro's storage behaviour. The
 * event a cached handler receives is Nitro's, though (see
 * `defineCachedEventHandler`).
 *
 * State lives here, not in the specs, and `resetNitroRuntime()` (run by
 * `test/fixtures/setup/nitro.ts` before every test) puts it back.
 *
 * Specs do not import this file; they use `test/helpers/nitro`, which
 * re-exports what a spec needs from it.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { defu } from 'defu'
import { createError, createEvent, defineEventHandler, isEvent } from 'h3'
import { createHooks } from 'hookable'
import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { createSiteConfigStack } from 'site-config-stack'
import type { SiteConfigInput, SiteConfigResolved, SiteConfigStack } from 'site-config-stack'
import { createStorage, prefixStorage } from 'unstorage'
import type { Storage } from 'unstorage'
import { vi } from 'vitest'

// ── useRuntimeConfig (nitropack/runtime/internal/config) ──────────────

/** nuxt-auth-utils' default cookie (`dist/runtime/server/lib/session.js`). */
const USER_SESSION_COOKIE_NAME = 'nuxt-auth-session'

/** A 32+ character `appSecret`, which `deriveSecret` requires. */
const TEST_APP_SECRET = 'unit-test-app-secret-0123456789abcdef'

/**
 * The runtime config every test starts from: the keys of
 * `runtimeConfig` in `nuxt.config.ts`, with neutral test values.
 */
export function defaultRuntimeConfig() {
  return {
    apiBaseUrl: 'http://backend.test/api/v1',
    agentGatewayUrl: 'http://gateway.test',
    djangoUrl: 'http://backend.test',
    mediaStreamPath: '',
    cacheBase: 'memory',
    cacheMemoryMaxMb: 128,
    appSecret: TEST_APP_SECRET,
    // What nuxt-auth-utils declares (its module.mjs), so a spec can rename it.
    session: { name: USER_SESSION_COOKIE_NAME },
    cachePurgeToken: '',
    contactAttachmentMaxBytes: 25 * 1024 * 1024,
    // Nuxt's own `runtimeConfig.app` defaults, which `nuxt/server`'s
    // Nitro implementation reads (`serverFetch` resolves paths against
    // `app.baseURL`).
    app: {
      baseURL: '/',
      buildAssetsDir: '/_nuxt/',
      cdnURL: '',
    },
    redis: {
      host: '',
      port: 6379,
      ttl: 3600,
      password: '',
      db: 3,
    },
    public: {
      appTitle: 'GrooveShop',
      baseUrl: 'https://platform.test',
      djangoHostName: 'platform.test',
      djangoUrl: 'https://platform.test',
      googleGsiEnable: false,
      // What @nuxtjs/i18n puts in the public config; the `tenant` app plugin
      // writes `baseUrl` per request (server/early-plugins/runtime-config.ts).
      i18n: { baseUrl: 'https://platform.test' },
      mapsTileJsonUrl: 'https://maps.platform.test/basemap.json',
      mediaStreamOrigin: 'https://assets.platform.test',
      mediaStreamPath: '/media_stream-image',
      titleSeparator: '|',
      static: { origin: 'https://static.platform.test' },
      version: '0.0.0-test',
    },
  }
}

export type TestRuntimeConfig = ReturnType<typeof defaultRuntimeConfig> & Record<string, any>

let runtimeConfig: TestRuntimeConfig = defaultRuntimeConfig()

/** Deep-merge `partial` over the current config (arrays are replaced). */
export function setRuntimeConfig(partial: Record<string, unknown>): TestRuntimeConfig {
  runtimeConfig = defu(partial, runtimeConfig) as TestRuntimeConfig
  return runtimeConfig
}

export function useRuntimeConfig(_event?: H3Event): TestRuntimeConfig {
  return runtimeConfig
}

// ── useEvent (nitropack/runtime/internal/context) ─────────────────────

/**
 * Nitro binds the current event with `unctx` over AsyncLocalStorage
 * (`experimental.asyncContext: true` in nuxt.config.ts); so does this.
 */
const eventContext = new AsyncLocalStorage<H3Event>()

export function runWithEvent<T>(event: H3Event, fn: () => T): T {
  return eventContext.run(event, fn)
}

export function useEvent(): H3Event {
  const event = eventContext.getStore()
  if (!event) {
    // Same error Nitro throws outside a request.
    throw createError({
      message: 'Nitro request context is not available. Note: This is an experimental feature and might be broken on non-Node.js environments.',
    })
  }
  return event
}

// ── defineCached* (nitropack/runtime/internal/cache) ──────────────────

export interface CacheOptions<E = H3Event> {
  name?: string
  group?: string
  maxAge?: number
  staleMaxAge?: number
  swr?: boolean
  varies?: string[]
  getKey?: (...args: any[]) => string | Promise<string>
  shouldBypassCache?: (event: E) => boolean | Promise<boolean>
  shouldInvalidateCache?: (event: E) => boolean | Promise<boolean>
  [key: string]: unknown
}

const cacheOptions = new WeakMap<object, CacheOptions>()

/** The options a `defineCachedEventHandler` / `defineCachedFunction` was given. */
export function cacheOptionsOf(cached: object): CacheOptions {
  const options = cacheOptions.get(cached)
  if (!options) throw new Error('Not created by defineCachedEventHandler / defineCachedFunction')
  return options
}

/** nitropack's `cloneWithProxy` (runtime/internal/cache.mjs). */
function cloneWithProxy<T extends object>(target: T, overrides: Record<PropertyKey, unknown>): T {
  return new Proxy(target, {
    get: (obj, property, receiver) => property in overrides ? overrides[property] : Reflect.get(obj, property, receiver),
    set: (obj, property, value, receiver) => {
      if (property in overrides) {
        overrides[property] = value
        return true
      }
      return Reflect.set(obj, property, value, receiver)
    },
  })
}

/**
 * Runs the handler on the event Nitro builds for a cached handler
 * (`nitropack/runtime/internal/cache.mjs`, `defineCachedEventHandler`):
 * a request whose headers are ONLY the `varies` headers, sharing the
 * incoming event's `context`. So a cached handler that reads the Host or
 * any other header off its own event sees `localhost`/nothing here, as it
 * does in production, where the answer would be cached for every
 * tenant. `getKey` gets the incoming event, as Nitro's does, and
 * `useEvent()` stays bound to it.
 */
export function defineCachedEventHandler<Request extends EventHandlerRequest, Response>(
  handler: EventHandler<Request, Response>,
  options: CacheOptions = {},
): EventHandler<Request, Response> {
  const variableHeaderNames = (options.varies ?? []).filter(Boolean).map(name => name.toLowerCase())
  const wrapped = defineEventHandler<Request>((incoming) => {
    const variableHeaders: Record<string, string | string[]> = {}
    for (const name of variableHeaderNames) {
      const value = incoming.node.req.headers[name]
      if (value !== undefined) variableHeaders[name] = value
    }
    const event = createEvent(cloneWithProxy(incoming.node.req, { headers: variableHeaders }), incoming.node.res)
    event.context = incoming.context
    // Nitro's copy reads the body from the shared node request stream.
    // `callRoute` goes through h3's `toPlainHandler`, which parks it on
    // the event's `_requestBody` (h3 1.x `readRawBody` reads it there
    // first), so carry that slot over too.
    event._requestBody = incoming._requestBody
    return handler(event as H3Event<Request>)
  })
  cacheOptions.set(wrapped, options)
  return wrapped as EventHandler<Request, Response>
}

export function defineCachedFunction<T, Args extends unknown[]>(
  fn: (...args: Args) => T | Promise<T>,
  options: CacheOptions = {},
): (...args: Args) => Promise<T> {
  // Nitro's one in-flight call per key (`pending` in nitropack
  // `runtime/internal/cache.mjs`): a caller of a key that is being read
  // joins that read instead of starting its own. Nothing is stored.
  const pending = new Map<string, Promise<T>>()
  const wrapped = async (...args: Args) => {
    if (!options.getKey) return fn(...args)
    const key = await options.getKey(...args)
    const joined = pending.get(key)
    if (joined) return joined
    const reading = Promise.resolve(fn(...args)).finally(() => pending.delete(key))
    pending.set(key, reading)
    return reading
  }
  cacheOptions.set(wrapped, options)
  return wrapped
}

// ── defineNitroPlugin (nitropack/runtime/internal/plugin) ─────────────

export type NitroTestPlugin = (nitroApp: { hooks: any }) => void | Promise<void>

/** Identity, like Nitro's. Run one with `runNitroPlugin`. */
export function defineNitroPlugin(plugin: NitroTestPlugin): NitroTestPlugin {
  return plugin
}

// ── normalizeRouteRulePath, useNitroApp ───────────────────────────────
//
// What `nuxt/server`'s Nitro 2 implementation (@nuxt/nitro-server
// `runtime/server.mjs` and `runtime/utils/route-rules.mjs`) imports from
// the build: the route-rules path normaliser Nuxt generates as
// `#internal/nuxt/route-rules.mjs`, and Nitro's app. No route rules are
// configured in a unit test, and no server answers `localFetch`.

/**
 * `#internal/nuxt/route-rules.mjs` as @nuxt/nitro-server's `index.mjs`
 * generates it for this app: the path decoded (`decodeRoutePath`), then
 * case-folded, because the router is not `sensitive`.
 */
export function normalizeRouteRulePath(path: string): string {
  if (typeof path !== 'string') return path
  let decoded = path
  if (path.includes('%')) {
    const queryIndex = path.indexOf('?')
    const pathname = queryIndex === -1 ? path : path.slice(0, queryIndex)
    try {
      decoded = queryIndex === -1 ? decodeURI(pathname) : decodeURI(pathname) + path.slice(queryIndex)
    }
    catch {
      decoded = path
    }
  }
  return decoded.toLowerCase()
}

/**
 * Nitro's in-process fetch (`nitroApp.localFetch`), which `nuxt/server`'s
 * `serverFetch` calls: a spy, unanswered until a spec answers it.
 */
export const localFetch = vi.fn(async (_path: string, _init?: RequestInit): Promise<Response> => {
  throw new Error('No Nitro server in a unit test: answer localFetch')
})

/** nitropack's `useNitroApp`: the runtime hooks and the in-process fetch. */
export function useNitroApp() {
  return {
    hooks: createHooks(),
    localFetch,
  }
}

// ── useStorage (nitropack/runtime/internal/storage) ───────────────────

/** The real unstorage, memory-backed; a fresh one per test. */
let storage: Storage = createStorage()

export function useStorage<T extends object = any>(base = ''): Storage<T> {
  return (base ? prefixStorage(storage, base) : storage) as unknown as Storage<T>
}

// ── evlog: log, useLogger ─────────────────────────────────────────────

type LogMethod = (...args: unknown[]) => void

/** evlog's global `log` (`evlog/dist/logger`), as spies. */
export const log = {
  debug: vi.fn<LogMethod>(),
  info: vi.fn<LogMethod>(),
  warn: vi.fn<LogMethod>(),
  error: vi.fn<LogMethod>(),
}

/** The request-scoped wide-event logger evlog's Nitro plugin puts on `event.context.log`. */
export interface TestRequestLogger {
  /** Every field `set` so far, deep-merged — what the wide event would carry. */
  readonly fields: Record<string, unknown>
  /** The level `setLevel` last chose, if any. */
  readonly level: string | undefined
  set: (fields: Record<string, unknown>) => void
  /** Records an error on the wide event, with context (evlog's `error(error, context?)`). */
  error: ReturnType<typeof vi.fn<(error: Error | string, context?: Record<string, unknown>) => void>>
  setLevel: (level: string) => void
  /** evlog's accessor for the fields set so far (`requestId` among them in production). */
  getContext: () => Record<string, unknown>
}

export function createRequestLogger(): TestRequestLogger {
  let fields: Record<string, unknown> = {}
  let level: string | undefined
  return {
    get fields() {
      return fields
    },
    get level() {
      return level
    },
    set(next) {
      fields = defu(next, fields)
    },
    error: vi.fn(),
    setLevel(next) {
      level = next
    },
    getContext() {
      return fields
    },
  }
}

/** Same contract as `evlog/dist/runtime/server/useLogger`. */
export function useLogger(event: H3Event, service?: string): TestRequestLogger {
  const logger = event.context.log as TestRequestLogger | undefined
  if (!logger) throw new Error('[evlog] Logger not initialized. Make sure the evlog Nitro plugin is registered.')
  if (service) logger.set({ service })
  return logger
}

// ── nuxt-auth-utils (dist/runtime/server/utils/session) ───────────────

/**
 * The visitor's session. One visitor per test: nuxt-auth-utils keeps it
 * in a sealed cookie, which a unit test has no second request to carry,
 * so the store is simply the session data the next call will read, for
 * a request that sends the session (`SESSION_COOKIE`).
 */
let sessionData: Record<string, unknown> = {}
/** The session config the last write passed (nuxt-auth-utils' third argument). */
let sessionWriteConfig: Record<string, unknown> | undefined
/** `getUserSession` calls on a request that carried no session. */
let sessionsMinted = 0

const TEST_SESSION_ID = 'unit-test-session'

export const testSession = {
  get data(): Record<string, any> {
    return sessionData
  },
  /** The config the last `setUserSession`/`replaceUserSession` was given, if any. */
  get writeConfig(): Record<string, unknown> | undefined {
    return sessionWriteConfig
  },
  /**
   * How many sessions a read created: nuxt-auth-utils' `getUserSession`
   * on a request without one mints a session and sets its cookie.
   */
  get minted(): number {
    return sessionsMinted
  },
  set(data: Record<string, unknown>) {
    sessionData = structuredClone(data)
  },
}

type AnyEvent = H3Event | { req: Request, res: { headers: Headers } }

function isPortable(event: AnyEvent): event is { req: Request, res: { headers: Headers } } {
  return 'req' in event && event.req instanceof Request
}

/**
 * Whether `event` has the session the way `nuxt/server` finds it: the
 * cookie the browser sent, or the sealed cookie a write earlier in the
 * request already put on the response. Either event kind: h3's carries
 * `headers`, the portable `nuxt/server` one `req.headers`.
 */
function sessionName(): string {
  return String((runtimeConfig.session as { name: string }).name)
}

function carriesSession(event: AnyEvent): boolean {
  const name = sessionName()
  const headers = isPortable(event) ? event.req.headers : (event as H3Event).headers
  if ((headers.get('cookie') ?? '').split(';').some(part => part.trim().startsWith(`${name}=`))) return true
  return isPortable(event) && event.res.headers.getSetCookie()
    .some(cookie => cookie.startsWith(`${name}=`) && !cookie.startsWith(`${name}=;`))
}

/**
 * Put the session's cookie on the response, as `nuxt/server`'s
 * `setSessionCookie` does: one per name, a later write replacing it.
 */
function setSessionCookie(event: AnyEvent, value: string): void {
  if (!isPortable(event)) return
  const name = sessionName()
  const others = event.res.headers.getSetCookie().filter(cookie => !cookie.startsWith(`${name}=`))
  event.res.headers.delete('set-cookie')
  for (const cookie of others) event.res.headers.append('set-cookie', cookie)
  event.res.headers.append('set-cookie', value ? `${name}=${value}; Path=/; HttpOnly; SameSite=Lax` : `${name}=; Max-Age=0; Path=/`)
}

/** Seal the session into the response, as `nuxt/server`'s `useSession` does. */
function sealOnResponse(event: AnyEvent): void {
  if (carriesSession(event)) return
  setSessionCookie(event, 'sealed')
}

/** A request without the session gets a new, empty one, as h3 mints it. */
export async function getUserSession(event: AnyEvent): Promise<Record<string, any>> {
  const minted = !carriesSession(event)
  sealOnResponse(event)
  if (minted) {
    sessionsMinted += 1
    return { id: TEST_SESSION_ID }
  }
  return { ...structuredClone(sessionData), id: TEST_SESSION_ID }
}

export async function setUserSession(event: AnyEvent, data: Record<string, unknown>, config?: Record<string, unknown>) {
  // A write seals the updated session onto the response, as
  // `nuxt/server`'s `updateSession` does, whether or not the request had one.
  setSessionCookie(event, 'sealed')
  sessionWriteConfig = config
  sessionData = defu(structuredClone(data), sessionData)
  return sessionData
}

export async function replaceUserSession(event: AnyEvent, data: Record<string, unknown>, config?: Record<string, unknown>) {
  setSessionCookie(event, 'sealed')
  sessionWriteConfig = config
  const { id: _id, ...rest } = data
  sessionData = structuredClone(rest)
  return sessionData
}

export async function clearUserSession(event: AnyEvent) {
  sessionData = {}
  setSessionCookie(event, '')
  return true
}

export async function requireUserSession(event: H3Event, opts: { statusCode?: number, message?: string } = {}) {
  const session = await getUserSession(event)
  if (!session.user) {
    if (isEvent(event)) {
      throw createError({ status: opts.statusCode || 401, message: opts.message || 'Unauthorized' })
    }
    throw new Response(opts.message || 'Unauthorized', { status: opts.statusCode || 401 })
  }
  return session
}

// ── nuxt-site-config (dist/runtime/server/composables/*SiteConfig) ────

function siteConfigStackOf(event: H3Event): SiteConfigStack {
  event.context.siteConfig ||= createSiteConfigStack()
  return event.context.siteConfig as SiteConfigStack
}

export function updateSiteConfig(event: H3Event, input: SiteConfigInput): void {
  siteConfigStackOf(event).push(input)
}

export function getSiteConfig(event: H3Event, options?: Record<string, unknown>): SiteConfigResolved {
  return siteConfigStackOf(event).get(
    defu(options, useRuntimeConfig(event)['nuxt-site-config'], { debug: false }),
  )
}

// ── @nuxtjs/sitemap (dist/runtime/server/composables/*) ───────────────

export function asSitemapUrl<T>(url: T): T {
  return url
}

// ── The backend: the `fetch` under Nitro's `$fetch` ───────────────────

/**
 * The network, as a spy. Nitro's global `$fetch` is ofetch; the setup
 * file installs a REAL ofetch over this, so query serialisation, header
 * merging, `$fetch.create` interceptors, retries and `FetchError`s all
 * behave as in production and only the HTTP exchange is faked. h3's
 * `proxyRequest` calls the global `fetch`, which is this too.
 *
 * With no reply configured every request fails loudly.
 */
export const backendFetch = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
  throw new Error(`Unexpected backend request: ${String(input instanceof Request ? input.url : input)}`)
})

// ── Reset ─────────────────────────────────────────────────────────────

/** The store a test's requests are for (`serveStore`). */
export const testStore: { tenant?: object } = {}

/**
 * Every request the test makes from here on reaches its route with
 * `tenant` as `context.tenant`, as `server/middleware/0.tenant.ts` leaves
 * it. Unset between tests: a route that asks about the store then finds none.
 */
export function serveStore(tenant: object): void {
  testStore.tenant = tenant
}

export function resetNitroRuntime(): void {
  delete testStore.tenant
  runtimeConfig = defaultRuntimeConfig()
  storage = createStorage()
  sessionData = {}
  sessionWriteConfig = undefined
  sessionsMinted = 0
}
