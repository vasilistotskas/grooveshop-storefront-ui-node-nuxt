/**
 * The second rule of a private page's preview (`PRIVATE_PAGES`): the browser
 * neither sends nor reads anything of the person whose browser it is. Run as
 * the first script of the page (`app/private-preview/server.ts` writes its
 * source there), before the app's own scripts are fetched, so nothing of the
 * page ever holds the originals:
 *
 * - `fetch` sends no cookie, and only reads: a request that writes is refused;
 * - what else can ask the server with a cookie (`XMLHttpRequest`, `WebSocket`,
 *   `EventSource`, `sendBeacon`) is refused;
 * - `document.cookie` is empty and keeps nothing, and the two storages are
 *   empty ones that last as long as the page;
 * - what joins the page to the browser's other tabs or keeps data for them
 *   (`BroadcastChannel`, `cookieStore`, `indexedDB`, `caches`, a shared or a
 *   service worker) is not there, as in a browser that lacks it.
 *
 * The cookies that matter are `HttpOnly`: only the browser attaches them, and
 * what it fetches by itself (the document, the payload it preloads, scripts,
 * pictures) is anonymous by the first rule, not by this one.
 *
 * Whatever is refused is told to the editor, which names it.
 *
 * It travels as its own source, so it uses nothing from outside itself.
 */
export function guardPrivatePreview(channel: string): void {
  const nativeFetch = window.fetch.bind(window)
  const refuse = (request: string): Error => {
    if (window.parent !== window) window.parent.postMessage({ channel, type: 'refused', request }, window.location.origin)
    return new Error(`The private preview refused ${request}`)
  }
  const replace = (target: object, name: string, value: unknown) => Object.defineProperty(target, name, { value, configurable: true })

  replace(window, 'fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const { method, url } = input instanceof Request ? input : { method: 'GET', url: String(input) }
    const verb = (init?.method ?? method).toUpperCase()
    if (verb !== 'GET' && verb !== 'HEAD') return Promise.reject(refuse(`${verb} ${new URL(url, window.location.href).pathname}`))
    return nativeFetch(input, { ...init, credentials: 'omit' })
  })
  for (const name of ['XMLHttpRequest', 'WebSocket', 'EventSource']) {
    replace(window, name, function () {
      throw refuse(name)
    })
  }
  replace(navigator, 'sendBeacon', () => {
    refuse('sendBeacon')
    return false
  })

  Object.defineProperty(document, 'cookie', { get: () => '', set: () => {}, configurable: true })
  for (const name of ['localStorage', 'sessionStorage']) {
    const kept = new Map<string, string>()
    replace(window, name, {
      get length() {
        return kept.size
      },
      key: (index: number) => [...kept.keys()][index] ?? null,
      getItem: (key: string) => kept.get(String(key)) ?? null,
      setItem: (key: string, value: string) => {
        kept.set(String(key), String(value))
      },
      removeItem: (key: string) => {
        kept.delete(String(key))
      },
      clear: () => kept.clear(),
    })
  }
  for (const name of ['BroadcastChannel', 'cookieStore', 'indexedDB', 'caches', 'SharedWorker']) Reflect.deleteProperty(window, name)
  Reflect.deleteProperty(Navigator.prototype, 'serviceWorker')
}
