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
 *   service worker) is not there, as in a browser that lacks it, and what
 *   another tab writes to the storage is not heard.
 *
 * The cookies that matter are `HttpOnly`: only the browser attaches them, and
 * what it fetches by itself (the document, the payload it preloads, scripts,
 * pictures) is anonymous by the first rule, not by this one.
 *
 * It also asks for nothing ahead (`connection.saveData`): the links Nuxt would
 * preload go out as `<link>` tags, past `fetch`, with the person's cookies.
 *
 * The page is a picture, in the editor's frame or opened by itself: a press, a
 * key or a click reaches nothing in it, and no form is sent, before its scripts
 * are there too. What listens at the document (the editor's bridge) hears them.
 *
 * Whatever is refused is told to the editor, which names it.
 *
 * It travels as its own source, so it uses nothing from outside itself, and
 * reaches the page through `globalThis` alone: Nuxt's server build writes
 * `undefined` for a bare `window`, `document`, `navigator` or `location`.
 */
export function guardPrivatePreview(channel: string): void {
  const page = globalThis
  const nativeFetch = page.fetch.bind(page)
  const refuse = (request: string): Error => {
    if (!Object.is(page.parent, page)) page.parent.postMessage({ channel, type: 'refused', request }, page.location.origin)
    return new Error(`The private preview refused ${request}`)
  }
  const replace = (target: object, name: string, value: unknown) => Object.defineProperty(target, name, { value, configurable: true })

  replace(page, 'fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const { method, url } = input instanceof Request ? input : { method: 'GET', url: String(input) }
    const verb = (init?.method ?? method).toUpperCase()
    if (verb !== 'GET' && verb !== 'HEAD') return Promise.reject(refuse(`${verb} ${new URL(url, page.location.href).pathname}`))
    return nativeFetch(input, { ...init, credentials: 'omit' })
  })
  for (const name of ['XMLHttpRequest', 'WebSocket', 'EventSource']) {
    replace(page, name, function () {
      throw refuse(name)
    })
  }
  replace(page.navigator, 'sendBeacon', () => {
    refuse('sendBeacon')
    return false
  })

  replace(page.navigator, 'connection', { saveData: true })

  Object.defineProperty(page.document, 'cookie', { get: () => '', set: () => {}, configurable: true })
  for (const name of ['localStorage', 'sessionStorage']) {
    const kept = new Map<string, string>()
    replace(page, name, {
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
  for (const name of ['BroadcastChannel', 'cookieStore', 'indexedDB', 'caches', 'SharedWorker']) Reflect.deleteProperty(page, name)
  Reflect.deleteProperty(page.Navigator.prototype, 'serviceWorker')
  page.addEventListener('storage', event => event.stopImmediatePropagation(), true)

  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click', 'submit']) {
    page.document.addEventListener(type, (event) => {
      event.stopPropagation()
      if (type === 'click' || type === 'submit') event.preventDefault()
    }, true)
  }
  replace(page.HTMLFormElement.prototype, 'submit', () => {
    refuse('a form')
  })
}
