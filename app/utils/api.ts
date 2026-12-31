import type { FetchContext } from 'ofetch'
import type { $Fetch, NuxtApp } from '#app'

/**
 * The `onRequest` hook that states the PAGE's locale on a request to the
 * storefront's own `/api`.
 *
 * A browser-originated `/api` call does not carry the page path, and an
 * SSR sub-request is a separate Nitro event that inherits only the page
 * request's headers — nitropack's `event.$fetch` goes through h3
 * `fetchWithEvent`, which forwards headers and not `event.context`
 * (nitro v2 `src/runtime/internal/app.ts`). So the page locale has to
 * travel as a header, and `server/middleware/1.locale.ts` reads it back.
 *
 * `$i18n.locale` is the locale @nuxtjs/i18n resolved for the page being
 * rendered (from its path prefix under `prefix_except_default`), on the
 * server during SSR and in the browser afterwards. It is read when the
 * request is made, not when the hook is created, so a client-side
 * language switch applies to the very next call.
 *
 * A call that names its own language keeps it: the checkout's order is
 * placed in the language its legal texts were read in, whatever the page
 * switched to while it was being placed (`useCheckoutSubmit`).
 */
export function pageLocaleHeader(nuxtApp: NuxtApp) {
  return ({ request, options }: FetchContext): void => {
    if (typeof request === 'string' && request.startsWith('/api/') && !options.headers.has('X-Language')) {
      options.headers.set('X-Language', nuxtApp.$i18n.locale.value)
    }
  }
}

/**
 * The `onRequest` hook that keeps the browser's HTTP cache out of a call
 * to the storefront's own `/api`: every answer is this visitor's, now.
 *
 * The server says so too (`private, no-store`, server/utils/edgeCache.ts),
 * but a browser that already stored an answer never asks again. HTTP lets
 * it keep a 404 or a 410 that carried no `Cache-Control`, and on
 * 2026-10-27 an iPhone replayed the 410 of a session that had expired two
 * days earlier after every sign-in, so each one ended in "session
 * expired". `no-store` neither reads nor writes the cache. Browser only:
 * a server-side render calls its own routes in-process.
 */
export function bypassBrowserCache({ request, options }: FetchContext): void {
  if (import.meta.client && typeof request === 'string' && request.startsWith('/api/')) {
    options.cache = 'no-store'
  }
}

const GATEWAY_TIMEOUT = 504

/**
 * How often a read is asked again while the server cannot judge its session: every
 * second of a change under way, which takes Django a few at most, and once it can
 * say whether the sign-in has ended, ten seconds after the change.
 */
const SESSION_REPLACED_REPEATS = 5

/**
 * The `onRequest` hook for a call to the storefront's own `/api` that fails
 * with a 5xx, or because the session it was sent with was replaced.
 *
 * - While the server renders, the page goes on without what it asked for, so
 *   no cache may keep it (`markDegradedRender`), whichever read it was.
 * - A 504 says Django let the time run out (`server/utils/djangoLimits.ts`):
 *   ofetch would ask the same again, and the visitor would wait twice.
 * - `SESSION_REPLACED`: the browser asks a read (`isReadCall`) again when the
 *   answer's `Retry-After` says, with the session it has by then; a change is
 *   never sent twice. A page the server draws does not wait for it: the browser
 *   asks once it has the page.
 */
export function onFailedCall(nuxtApp: NuxtApp) {
  const event = nuxtApp.ssrContext?.event
  return ({ request, options }: FetchContext): void => {
    if (typeof request !== 'string' || !request.startsWith('/api/')) return
    options.onResponseError = [
      ({ response, options }) => {
        if (response.status === GATEWAY_TIMEOUT || (event && response.status === SESSION_REPLACED)) options.retry = false
        else if (response.status === SESSION_REPLACED) {
          options.retryDelay = Number(response.headers.get('Retry-After')) * 1_000
          // ofetch counts the tries down here, so the second finds a number.
          if (isReadCall(request, options.method)) options.retry ??= SESSION_REPLACED_REPEATS
        }
        if (event && response.status >= 500) markDegradedRender(event)
      },
      ...[options.onResponseError ?? []].flat(),
    ]
  }
}

/**
 * The `onRequest` hook, the server's alone, that keeps the shopper's session
 * through a page it draws. Its calls to the storefront's own `/api` are requests of their own, and
 * what they set reaches nobody by itself (Nuxt, "Pass Cookies From Server-side
 * API Calls on SSR Response"). Django says a session's new name once and knows the
 * old one no more, so one that a call was given would be lost with the page.
 *
 * - The session cookie an answer sets, that one only, goes out with the page: the
 *   last one, once.
 * - The calls after it that bring the visitor's cookies bring this session, no
 *   longer the one the page was asked for with.
 *
 * Nothing for a visitor who brought no session. So a page the cache keeps never
 * has one: its render is given no cookies (Nitro's cached handler).
 */
export function keepRenderSession(): (context: FetchContext) => void {
  const { name } = useRuntimeConfig().session
  const isSession = (cookie: string) => cookie.startsWith(`${name}=`)
  const brought = useRequestHeader('cookie')?.split('; ').some(isSession)
  if (!brought) return () => {}

  const pageCookies = useResponseHeader('set-cookie')
  const cookiesOfPage = () => [pageCookies.value ?? []].flat().map(String)
  return ({ request, options }) => {
    if (typeof request !== 'string' || !request.startsWith('/api/')) return
    const session = cookiesOfPage().findLast(isSession)?.split(';')[0]
    const cookies = options.headers.get('cookie')
    if (session && cookies) {
      options.headers.set('cookie', cookies.split('; ').map(cookie => isSession(cookie) ? session : cookie).join('; '))
    }
    options.onResponse = [
      ({ response }) => {
        const given = response.headers.getSetCookie().findLast(isSession)
        if (given) pageCookies.value = [...cookiesOfPage().filter(cookie => !isSession(cookie)), given]
      },
      ...[options.onResponse ?? []].flat(),
    ]
  }
}

/**
 * The `onRequest` hooks every app fetcher runs: `$api`
 * (app/plugins/api.ts) and `useApi` / `useLazyApi` / `useRequestApi`
 * (app/composables/useApi.ts).
 */
export function apiRequestHooks(nuxtApp: NuxtApp) {
  return [
    pageLocaleHeader(nuxtApp),
    bypassBrowserCache,
    onFailedCall(nuxtApp),
    ...(import.meta.server ? [keepRenderSession()] : []),
  ]
}

/**
 * The app's fetcher for the storefront's own `/api`, used wherever the
 * app would otherwise call `$fetch`. `$fetch` itself is deliberately not
 * globally configurable (Nuxt 4 "Custom useFetch" recipe), so the
 * instance lives on the Nuxt app (`app/plugins/api.ts`) and this
 * resolves it at call time.
 *
 * An auto-imported function rather than `useNuxtApp().$api` at every
 * call site, so a call site reads the same as it did with `$fetch` and a
 * test mocks it with `mockNuxtImport('$api', ...)` — a provided
 * `$api` is a non-writable getter (`nuxtApp.provide` → `defineGetter`).
 * `useNuxtApp()` is valid here outside `setup()`: in the browser the app
 * is a singleton (`callWithNuxt` sets it once), and on the server
 * `experimental.asyncContext` carries it across awaits.
 */
export const $api = ((...args: Parameters<$Fetch>) =>
  useNuxtApp().$api(...args)) as $Fetch
