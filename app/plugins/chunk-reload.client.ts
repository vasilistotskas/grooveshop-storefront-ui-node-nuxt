/**
 * How long one address counts as loaded again. A script on a stalled
 * connection can take far longer to fail than `reloadNuxtApp`'s own ten
 * seconds, and the page then loaded again after every failure, without end.
 */
const RELOADED_FOR_MS = 5 * 60 * 1000

/** What `reloadNuxtApp` remembers for the tab, which it renews when it loads a page again. */
function lastReload(): string | null {
  try {
    return sessionStorage.getItem('nuxt:reload')
  }
  catch {
    // A browser that keeps nothing: every reload is the first.
    return null
  }
}

/**
 * Loads the page again when one of its scripts cannot be downloaded or a newer
 * build is out: the build the browser holds may be gone. After a failed script,
 * once in `RELOADED_FOR_MS` for one address, which `reloadNuxtApp` remembers
 * for the tab.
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
 * Whoever keeps a page without one of its parts is told so (`useLostPartNotice`):
 * after what they typed, after a second failure, and once their connection is back.
 *
 * A browser that is offline keeps the page it shows: loading it again would
 * put the browser's own error page in its place. A navigation still goes to
 * its page, as a plain link would.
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
    /** The parts that lost their script as the page came alive: what the server drew of them answers to nothing. */
    const deadParts: Node[] = []
    let lostAtStart = false

    const tell = () => {
      lost.value = true
    }
    function loadAgain() {
      const before = lastReload()
      // Without a path it reloads the address as it is, query and fragment included.
      reloadNuxtApp({ ttl: RELOADED_FOR_MS })
      if (lastReload() === before) tell()
    }

    nuxtApp.hook('page:part-lost', (part) => {
      deadParts.push(part)
    })
    nuxtApp.hook('app:chunkError', () => {
      const heading = navigation.fullPath()
      const { pathname, search, hash } = window.location
      if (heading !== undefined && heading !== pathname + search + hash) {
        reloadNuxtApp({ path: heading, ttl: RELOADED_FOR_MS })
      }
      else if (!navigator.onLine) window.addEventListener('online', tell, { once: true })
      else if (typedHere().size === 0) loadAgain()
      else if (nuxtApp.isHydrating) lostAtStart = true
      else tell()
    })
    nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
      if (!lostAtStart) return
      const typed = [...typedHere()]
      if (deadParts.some(part => typed.some(field => isInPart(part, field)))) loadAgain()
      else tell()
    })
    nuxtApp.hook('app:error', (error) => {
      if (lostAtStart && error instanceof StartupFailedError) loadAgain()
    })

    nuxtApp.hook('app:manifest:update', () => {
      if (typedHere().size === 0) return reloadNuxtApp()
      useRouter().beforeResolve((to, from) => {
        if (to.path !== from.path) reloadNuxtApp({ path: to.fullPath })
      })
    })
  },
})
