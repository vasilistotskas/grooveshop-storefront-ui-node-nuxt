/** What the server draws closed and the browser's own search may open (`hidden="until-found"`), once it has. */
const FOUND = '[data-slot="content"][data-state="closed"]:not([hidden])'

/**
 * Opens what the browser's own search found while it was only the server's
 * markup: a section answers nothing until the visitor nears it, so the text it
 * showed stood under a button that still said "closed", and the first press on
 * that did nothing to be seen. Once the component is live it is told what the
 * browser had told nobody (`beforematch`), and answers as it does then. `loaded`
 * is the script of the component that listens, where that is one of its own.
 */
export function useFoundBeforeHydration(loaded?: () => Promise<unknown>): void {
  const instance = getCurrentInstance()
  let found: Element[] = []
  onBeforeMount(() => {
    const root = instance?.vnode.el
    if (root instanceof Element) found = [...root.querySelectorAll(FOUND), ...root.matches(FOUND) ? [root] : []]
  })
  onHydrated(async () => {
    if (found.length === 0) return
    await loaded?.()
    // Its listeners are there once it is drawn.
    requestAnimationFrame(() => {
      for (const place of found) if (place.isConnected) place.dispatchEvent(new Event('beforematch', { bubbles: true }))
    })
  })
}
