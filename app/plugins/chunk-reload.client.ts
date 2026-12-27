import type { ComponentPublicInstance } from 'vue'

/**
 * How long one address counts as loaded again: longer than a script on a stalled
 * connection takes to fail, or the page would load after every failure, without end.
 */
const LOADED_AGAIN_FOR_MS = 5 * 60 * 1000

/**
 * Loads the page again when one of its scripts cannot be downloaded or a newer
 * build is out: the build the browser holds may be gone. After a failed script,
 * once in `LOADED_AGAIN_FOR_MS` for one address (`loadAgainOnce`).
 *
 * Nuxt's own plugin for it (`emitRouteChunkError: 'automatic-immediate'`)
 * reloads at the route being navigated to, else at `nuxtApp._route`, which is
 * still `/` once the router's first navigation has failed: a visitor of a
 * product page whose start-up script failed was taken to the home page
 * (storefront#621, nuxt 4.7.1). Here the address in the browser counts until a
 * navigation heads somewhere else, so the page they opened is the one that
 * loads again and, when the script fails a second time, the one the start-up
 * guard keeps.
 *
 * A page somebody has typed in stays as long as what they typed is of use
 * (#969): it went live, and the part they typed in with it, whichever script is
 * missing. While it still starts, that is waited for. One that could not start, or
 * whose form is what was lost, loads again. A newer build comes with the next page
 * they open, since Nuxt tells of it once.
 *
 * Whoever keeps a page without one of its parts is told so (`useLostPartNotice`),
 * for as long as the part is missing from the page they are on. That takes an app
 * that runs: one that could not start a second time leaves the server's page, whose
 * links are plain links, without a word.
 *
 * A browser that is offline keeps the page it shows: loading it again would
 * put the browser's own error page in its place. What becomes of it is decided
 * once the connection is back. A navigation still goes to its page, as a plain
 * link would.
 *
 * Ordered with the guard, before every plugin that downloads a script.
 */
export default defineNuxtPlugin({
  name: 'chunk-reload',
  order: -25,
  setup(nuxtApp) {
    const navigation = navigationTargetOf(nuxtApp)
    const typedHere = watchTyping()
    const lost = useLostPart()
    let app: 'starting' | 'live' | 'failed' = 'starting'
    /** The parts whose script was lost: what the server drew of one answers to nothing. */
    let parts: ComponentPublicInstance[] = []
    let undecided = false
    let toldAt: string | undefined

    function tell() {
      lost.value = true
      toldAt = window.location.pathname
    }
    function loadAgain(path?: string) {
      if (!loadAgainOnce(LOADED_AGAIN_FOR_MS, path)) tell()
    }

    /** What becomes of a page that lost a script, asked whenever something it waits for has come. */
    function decide() {
      if (!undecided || !navigator.onLine) return
      const typed = [...typedHere()]
      if (typed.length > 0 && app === 'starting') return
      undecided = false
      if (typed.length === 0 || app === 'failed' || parts.some(part => typed.some(field => isInPart(part.$el, field)))) loadAgain()
      else tell()
    }

    nuxtApp.hook('page:part-lost', (part) => {
      parts.push(part)
    })
    nuxtApp.hook('app:chunkError', () => {
      const heading = navigation.fullPath()
      const { pathname, search, hash } = window.location
      if (heading !== undefined && heading !== pathname + search + hash) return loadAgain(heading)
      undecided = true
      decide()
    })
    nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
      app = 'live'
      decide()
    })
    nuxtApp.hook('app:error', (error) => {
      if (!(error instanceof StartupFailedError)) return
      app = 'failed'
      decide()
    })
    useEventListener(window, 'online', decide)

    // The next page is told of only what it misses itself: a part of the header went along, one of the last page did not.
    nuxtApp.hook('page:finish', () => {
      parts = parts.filter(part => part.$el?.isConnected)
      if (toldAt !== window.location.pathname && parts.length === 0) lost.value = false
    })

    nuxtApp.hook('app:manifest:update', () => {
      if (typedHere().size === 0) return reloadNuxtApp()
      useRouter().beforeResolve((to, from) => {
        if (to.path !== from.path) reloadNuxtApp({ path: to.fullPath })
      })
    })
  },
})
