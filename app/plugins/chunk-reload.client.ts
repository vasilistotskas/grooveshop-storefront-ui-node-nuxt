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
 * A page a link leads to is opened as a document whenever a script of it is lost
 * on the way there, as a plain link would, offline or not and however often. A
 * redirect as the app starts (a sign-in, the saved language) is such a move too.
 * Nothing loads without end all the same: the server draws the document from the
 * session, the cart and the language the browser then reads, so both send the
 * visitor to the same place. A redirect only one of the two makes would break that.
 * So is the next page when the part it would stand in, a
 * layout or a frame, is what the page they leave had lost: nothing would draw it.
 *
 * A page somebody has typed in stays as long as what they typed is of use
 * (#969): it went live, and the part they typed in with it, whichever script is
 * missing. While it still starts, that is waited for. One that could not start, or
 * whose form is what was lost, loads again. A newer build comes with the next page
 * they open, since Nuxt tells of it once.
 *
 * A page that says something is under way on it stays too, typed in or not
 * (`usePageHold`): an order on its way would be placed without its shopper ever
 * seeing its confirmation, and one not answered yet would be placed twice.
 *
 * Whoever keeps a page without one of its parts is told so (`useLostPartNotice`),
 * for as long as the part is missing from the page they are on. That takes an app
 * that runs: one that could not start a second time leaves the server's page, whose
 * links are plain links, without a word.
 *
 * A browser that is offline keeps the page it shows: loading it again would
 * put the browser's own error page in its place. What becomes of it is decided
 * once the connection is back, if they are still on it.
 *
 * Ordered with the guard, before every plugin that downloads a script.
 */
export default defineNuxtPlugin({
  name: 'chunk-reload',
  order: -25,
  setup(nuxtApp) {
    const navigation = navigationTargetOf(nuxtApp)
    const typedHere = watchTyping()
    const { held } = usePageHold()
    const lost = useLostPart()
    let app: 'starting' | 'live' | 'failed' = 'starting'
    /** The parts whose script was lost: what the server drew of one answers to nothing. */
    let parts: ComponentPublicInstance[] = []
    /** The page that lost a script last. */
    let lostAt: string | undefined
    let undecided = false

    /** The address in the browser, as a route's `fullPath` has it. */
    function address(): string {
      const { pathname, search, hash } = window.location
      return pathname + search + hash
    }
    /** Opens the page at `path` as a document. At its address already, a `path` with a fragment would only scroll. */
    function openPage(path: string) {
      reloadNuxtApp({ path: path === address() ? undefined : path, force: true })
    }

    /**
     * The page a link is taking the visitor to, until it stands. The address is that
     * page's before its own scripts are asked for; the route the app shows
     * (`useRoute()`) follows once they are there.
     */
    function onItsWay(): string | undefined {
      const heading = navigation.fullPath()
      if (heading !== undefined) return heading === address() ? undefined : heading
      if (app !== 'live') return
      const { fullPath } = useRouter().currentRoute.value
      return fullPath === useRoute().fullPath ? undefined : fullPath
    }

    /** What becomes of a page that lost a script, asked whenever something it waits for has come. */
    function decide() {
      if (!undecided || !navigator.onLine) return
      const typed = [...typedHere()]
      if (typed.length > 0 && app === 'starting') return
      undecided = false
      const isOfUse = held.value || (typed.length > 0 && app === 'live' && !parts.some(part => typed.some(field => isInPart(part.$el, field))))
      if (isOfUse || !loadAgainOnce(LOADED_AGAIN_FOR_MS)) lost.value = true
    }

    /** Ends what is told, or not decided yet, of a page they have left. A part of the header went along with them. */
    function leave() {
      parts = parts.filter(part => part.$el?.isConnected)
      if (lostAt === window.location.pathname || parts.length > 0) return
      undecided = false
      lost.value = false
    }

    nuxtApp.hook('page:part-lost', (part) => {
      parts.push(part)
      // The last page's layout is still there when the next page is (`page:finish`).
      onUnmounted(leave, part.$)
    })
    nuxtApp.hook('app:chunkError', () => {
      const path = onItsWay()
      if (path !== undefined) return openPage(path)
      lostAt = window.location.pathname
      undecided = true
      decide()
    })
    nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
      app = 'live'
      decide()
      useRouter().beforeResolve((to, from) => {
        const stays = to.path !== from.path && to.meta.layout === from.meta.layout
        if (stays && parts.some(part => part.$.slots.default && part.$el?.isConnected)) openPage(to.fullPath)
      })
    })
    nuxtApp.hook('app:error', (error) => {
      if (!(error instanceof StartupFailedError)) return
      app = 'failed'
      decide()
    })
    useEventListener(window, 'online', decide)
    nuxtApp.hook('page:finish', leave)

    nuxtApp.hook('app:manifest:update', () => {
      if (typedHere().size === 0 && !held.value) return reloadNuxtApp()
      useRouter().beforeResolve((to, from) => {
        if (to.path !== from.path) reloadNuxtApp({ path: to.fullPath })
      })
    })
  },
})
