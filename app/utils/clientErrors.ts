/** Where a browser error surfaced. */
export type ClientErrorSource = 'vue-error' | 'app-error' | 'window-error' | 'unhandled-rejection' | 'chunk-error'

/** What `log.<level>` a report goes out at. */
export type ClientErrorLevel = 'error' | 'warn'

/**
 * An error as it goes over the wire. A native `Error` keeps `name`,
 * `message` and `stack` on its prototype, so JSON.stringify (and evlog's
 * client transport) turns it into `{}`; this shape is plain data instead.
 */
export type SerializedClientError = {
  name?: string
  message: string
  stack?: string
  status?: number
  statusText?: string
  /** The failed `/api` response's request id, to join this report to the server and Django lines. */
  requestId?: string
}

/**
 * One report as it goes to evlog's client transport. A type alias, not an
 * interface: `log.error` takes a `Record<string, unknown>`, which only an
 * alias satisfies.
 */
export type ClientErrorReport = {
  action: `client:${ClientErrorSource}`
  error: SerializedClientError
  /** Vue's lifecycle hint for a component error ("render function", …). */
  info?: string
  /** The browser cannot run this page at all (`browserCannotRunPage`). */
  unsupportedBrowser?: true
  /** What broke the start of the app, on a report of an error that followed from it (`createStartupGuard`). */
  startupError?: SerializedClientError
} & ClientErrorPage

/**
 * The page an error surfaced on, as route patterns (`/products/:id()/:slug()`),
 * never concrete paths: a path can carry a token (a password-reset key, a
 * newsletter or unsubscribe token). `route` is the page shown; `navigatingTo`
 * the page the latest navigation is heading for, until that page is shown or,
 * when the navigation failed, until the next navigation starts: a route
 * middleware or a page's setup fails before its page is shown, and the
 * reports that failure causes come after it.
 */
export type ClientErrorPage = {
  route?: string
  navigatingTo?: string
}

/** A route's pattern: the path of its deepest matched record; none when nothing matched. */
export function routePatternOf(route: { matched: ReadonlyArray<{ path: string }> }): string | undefined {
  return route.matched.at(-1)?.path
}

type RouteLike = { matched: ReadonlyArray<{ path: string }> }

/**
 * The page a report names: `shown` is the page on screen (Nuxt's deferred
 * `useRoute()`), `routed` the router's route, `target` the pattern of a
 * navigation that has not landed. Once the router has landed and the new
 * page is still setting up, the router's route is the page heading in.
 */
export function clientErrorPage(
  shown: RouteLike & { fullPath: string },
  routed: RouteLike & { fullPath: string },
  target: string | undefined,
): ClientErrorPage {
  const route = routePatternOf(shown)
  const navigatingTo = target ?? (routed.fullPath === shown.fullPath ? undefined : routePatternOf(routed))
  return { ...(route ? { route } : {}), ...(navigatingTo ? { navigatingTo } : {}) }
}

/**
 * The target of the latest navigation, from its start until it lands. Only
 * the navigation that set it clears it: a cancelled or redirected earlier
 * navigation settles after a later one has started. Navigations are told
 * apart by their location object, which Vue Router resolves once per
 * attempt and passes to every guard and `afterEach` (two attempts at one
 * URL share a path, not an object). A navigation that throws never lands
 * (Vue Router calls no `afterEach` for it), so its pattern stays until the
 * next one starts, and the reports its error causes name it; its address goes
 * with `fail`, since nothing heads there any more.
 */
export function createNavigationTarget() {
  let pending: { to: RouteLike & { fullPath: string }, pattern?: string, failed?: true } | undefined
  return {
    start(to: RouteLike & { fullPath: string }) {
      pending = { to, pattern: routePatternOf(to) }
    },
    settle(to: RouteLike) {
      if (pending?.to === to) pending = undefined
    },
    /** The visitor chose the page they are on: whatever was on its way is given up. */
    stay() {
      pending = undefined
    },
    /** Whether `at` is where the visitor is going, or, with no navigation on its way, where they are (`current`, the router's route). */
    leadsTo: (at: RouteLike, current: RouteLike) => (pending?.to ?? current) === at,
    /** The navigation threw. */
    fail(to: RouteLike) {
      if (pending?.to === to) pending.failed = true
    },
    pattern: () => pending?.pattern,
    /** The address a navigation is heading for, to load again (`plugins/chunk-reload.client.ts`); never for a report, which names patterns only. */
    fullPath: () => pending?.failed ? undefined : pending?.to.fullPath,
  }
}

const navigationTargets = new WeakMap<object, ReturnType<typeof createNavigationTarget>>()

/**
 * The navigation target of one Nuxt app, shared by the route middleware that
 * sets it (`0.navigation-target.global.ts`), the error-reporting plugin that
 * reads and settles it, and what else reads it: the chunk-reload plugin and
 * what waits before it moves the visitor (`useStillHeadedTo`). Keyed by the app, so no state outlives it.
 */
export function navigationTargetOf(nuxtApp: object): ReturnType<typeof createNavigationTarget> {
  let target = navigationTargets.get(nuxtApp)
  if (!target) navigationTargets.set(nuxtApp, target = createNavigationTarget())
  return target
}

/**
 * Distinct reports one page load may send. A component that throws on
 * every render would otherwise post the same error until the ingest
 * route's rate limit cuts the whole page off, hiding the errors after it.
 */
export const MAX_CLIENT_ERROR_REPORTS = 20

/** Bounds on what one report may carry. */
export const MAX_ERROR_MESSAGE_LENGTH = 500
export const MAX_ERROR_STACK_FRAMES = 8
export const MAX_ERROR_STACK_LENGTH = 2000

/**
 * Browser notices that say nothing about our code, reported by no one who
 * can act on them, so they are not reported at all:
 * - "ResizeObserver loop completed with undelivered notifications" (and
 *   the older "loop limit exceeded"): the spec's own benign notice that a
 *   resize was deferred to the next frame;
 * - "Error invoking postMessage: Java object is gone": an Android in-app
 *   browser (Facebook, Instagram) whose bridge object was torn down.
 */
const BROWSER_NOISE_MESSAGE = /^resizeobserver loop (?:completed with undelivered notifications|limit exceeded)\.?$|^error invoking postmessage: java object is gone$/i

/** A URL's query string and fragment can carry tokens: drop them. */
const URL_QUERY = /(https?:\/\/[^\s?#)'"]+)[?#][^\s)'"]*?(?=(?::\d+){1,2}(?:[\s)]|$)|[\s)'"]|$)/g

function redact(text: string): string {
  return text.replace(URL_QUERY, '$1')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function boundedStack(stack: string): string {
  return redact(stack.split('\n').slice(0, MAX_ERROR_STACK_FRAMES + 1).join('\n')).slice(0, MAX_ERROR_STACK_LENGTH)
}

function stringOf(value: unknown): string {
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value) ?? String(value)
  }
  catch {
    // Circular structures and BigInt have no JSON form.
    return Object.prototype.toString.call(value)
  }
}

/**
 * Turn whatever a browser hook received into plain, bounded, JSON-safe data:
 * name, message, the first stack frames, a NuxtError's status and the
 * request id of a failed `/api` response. Query
 * strings and fragments are dropped from every URL in it.
 */
export function serializeClientError(error: unknown): SerializedClientError {
  if (!isRecord(error)) return { message: redact(stringOf(error)).slice(0, MAX_ERROR_MESSAGE_LENGTH) }

  const message = typeof error.message === 'string' ? error.message : stringOf(error)
  const serialized: SerializedClientError = { message: redact(message).slice(0, MAX_ERROR_MESSAGE_LENGTH) }
  if (typeof error.name === 'string') serialized.name = error.name
  if (typeof error.stack === 'string') serialized.stack = boundedStack(error.stack)
  if (typeof error.status === 'number') serialized.status = error.status
  if (typeof error.statusText === 'string') serialized.statusText = redact(error.statusText).slice(0, MAX_ERROR_MESSAGE_LENGTH)
  const requestId = requestIdOf(error)
  if (requestId) serialized.requestId = requestId.slice(0, MAX_ERROR_MESSAGE_LENGTH)
  return serialized
}

/** Whether the error is a chunk download failure in the visitor's browser. */
export function isChunkLoadError(error: SerializedClientError): boolean {
  return error.name === 'ChunkLoadError' || isChunkLoadMessage(error.message)
}

/** Whether the error is a `fetch` that got no response in the visitor's browser. */
export function isNoResponseError(error: SerializedClientError): boolean {
  return isNoResponseMessage(error.message)
}

/** Whether the error is a browser notice that is not reported at all. */
export function isBrowserNoise(error: SerializedClientError): boolean {
  return BROWSER_NOISE_MESSAGE.test(error.message.trim())
}

/**
 * `warn` for the visitor's connection failing — a chunk that would not
 * download, a request that got no response — which is not ours to fix
 * but stays visible; `error` for everything else, which pages the team.
 */
export function levelOf(source: ClientErrorSource, error: SerializedClientError): ClientErrorLevel {
  return source === 'chunk-error' || isConnectionError(error) ? 'warn' : 'error'
}

/** Whether a report is the start of the app failing on the visitor's connection. */
function followsConnection(source: ClientErrorSource, startupError: SerializedClientError | undefined): boolean {
  return source === 'app-error' && startupError !== undefined && isConnectionError(startupError)
}

/**
 * Whether a page turned the visitor away and nothing of ours failed: what a link
 * led to is gone, or the page could not be read for want of a connection. Only
 * `pageError` makes a fatal error.
 */
function isPageRefusal(error: unknown, { status }: SerializedClientError): boolean {
  if (!isRecord(error) || error.fatal !== true) return false
  if (status !== undefined && status < 500) return true
  // The read's own error wraps the browser's: NuxtError, FetchError, TypeError.
  const causes: Record<string, unknown>[] = []
  for (let cause = error.cause; isRecord(cause) && !causes.includes(cause); cause = cause.cause) causes.push(cause)
  return causes.some(cause => isConnectionError(serializeClientError(cause)))
}

/** Whether the error is the visitor's connection failing. */
function isConnectionError(error: SerializedClientError): boolean {
  return isChunkLoadError(error) || isNoResponseError(error)
}

/**
 * Whether this browser cannot run the page at all: the page resolves its
 * chunks' `#entry` import through an import map (Nuxt's
 * `experimental.entryImportMap`, on by default), and the browser reads
 * none — Safari before 16.4, which also lacks `HTMLScriptElement.supports`
 * before 16. Not one lazy chunk loads there, so every error the page
 * reports follows from it: "Module specifier '#entry' does not start
 * with…", then "$routeBaseName is not a function" from the i18n plugin
 * that could not finish (production, 2026-10-16). The store chose to keep
 * the import map for every other visitor; such a page's reports go out at
 * `warn`, flagged, rather than page the team.
 */
export function browserCannotRunPage(
  page: { querySelector: (selector: string) => unknown },
  scriptElement: { supports?: (type: string) => boolean } | undefined,
): boolean {
  if (!page.querySelector('script[type="importmap"]')) return false
  return !(typeof scriptElement?.supports === 'function' && scriptElement.supports('importmap'))
}

function signatureOf(error: SerializedClientError): string {
  const firstFrame = error.stack?.split('\n').find(line => line.trim().startsWith('at ')) ?? ''
  return `${error.name ?? ''}:${error.message}:${firstFrame.trim()}`
}

/**
 * The page a report names, or none when naming it failed: the report runs
 * inside the hooks that catch errors, so a failure here would lose the
 * error it was about to report.
 */
function pageOf(page: (() => ClientErrorPage) | undefined): ClientErrorPage {
  try {
    return page?.() ?? {}
  }
  catch {
    return {}
  }
}

/**
 * A reporter that hands each DISTINCT browser error to `send` once per
 * page load, up to `MAX_CLIENT_ERROR_REPORTS`. One error can reach more
 * than one hook (a mount failure is both a Vue error and an app error),
 * and a failing render repeats. Browser noise is not handed over, and on
 * a browser that cannot run the page every report is a flagged `warn`.
 * `page`, read when an error is reported, names the page it surfaced on.
 *
 * `startupError` is what broke the app's start, while it starts and after a
 * failed start. Every error after it carries it. When it is the visitor's
 * connection, the start's own errors (`app-error`: a plugin, the first
 * navigation, the guard) follow from it and go out at `warn` like it: a
 * chunk that would not download left i18n without its context, and the
 * middleware then reported "i18n context is not initialized" as an error of
 * ours (storefront#680). An error from anywhere else may have a cause of its
 * own, so it keeps its level.
 *
 * A page that turned the visitor away (`isPageRefusal`) goes out at `warn` too:
 * a link to a product that is gone is no fault that pages the team.
 */
export function createClientErrorReporter(
  send: (level: ClientErrorLevel, report: ClientErrorReport) => void,
  options: { unsupportedBrowser?: boolean, page?: () => ClientErrorPage, startupError?: () => unknown } = {},
) {
  const seen = new Set<string>()
  return (source: ClientErrorSource, error: unknown, info?: string) => {
    if (seen.size >= MAX_CLIENT_ERROR_REPORTS) return
    const serialized = serializeClientError(error)
    if (isBrowserNoise(serialized)) return
    const signature = signatureOf(serialized)
    if (seen.has(signature)) return
    seen.add(signature)
    const broke = options.startupError?.()
    const startupError = broke === undefined || broke === error ? undefined : serializeClientError(broke)
    const report: ClientErrorReport = {
      action: `client:${source}`,
      error: serialized,
      ...(info ? { info } : {}),
      ...(startupError ? { startupError } : {}),
      ...pageOf(options.page),
    }
    if (options.unsupportedBrowser) send('warn', { ...report, unsupportedBrowser: true })
    else send(followsConnection(source, startupError) || isPageRefusal(error, serialized) ? 'warn' : levelOf(source, serialized), report)
  }
}
