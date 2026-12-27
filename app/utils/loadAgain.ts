/** Where the tab notes which page it loaded again, and until when that counts. */
const LOADED_AGAIN_KEY = 'loaded-again'

/**
 * Loads the page they are on again, at the address in the browser as it is, its
 * query and fragment included. Not when the tab has done so in the last `ttl`
 * ms, nor when it cannot note that it does (a browser that refuses
 * `sessionStorage`): a page that fails every time would load without end, which
 * `reloadNuxtApp` alone lets it. Says whether the page loads.
 */
export function loadAgainOnce(ttl: number): boolean {
  const page = window.location.pathname
  try {
    const last = JSON.parse(sessionStorage.getItem(LOADED_AGAIN_KEY) ?? 'null') as { page: string, until: number } | null
    if (last?.page === page && last.until > Date.now()) return false
    sessionStorage.setItem(LOADED_AGAIN_KEY, JSON.stringify({ page, until: Date.now() + ttl }))
  }
  catch {
    return false
  }
  reloadNuxtApp({ force: true })
  return true
}
