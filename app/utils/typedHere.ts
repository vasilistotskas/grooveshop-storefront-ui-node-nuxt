/** What somebody has typed on the page they are on. */
export interface TypedHere {
  /** Whether they have typed at all, also in a field that has left the page since. */
  typed: boolean
  /** The fields typed in that can still be asked about. */
  fields: Element[]
}

/**
 * Watches the typing on the page somebody is on, from when the app begins to start: `watchTyping` listens, and what it returns answers.
 *
 * The fields are held weakly. One that left the page took its whole subtree with it, and the page editor draws one
 * panel after another at one address: holding them kept every panel somebody had typed in.
 */
export function watchTyping(): () => TypedHere {
  let address = window.location.pathname
  let seen = new WeakSet<Element>()
  let typedIn: WeakRef<Element>[] = []
  function onThisPage(): WeakRef<Element>[] {
    if (address !== window.location.pathname) {
      address = window.location.pathname
      seen = new WeakSet()
      typedIn = []
    }
    return typedIn
  }
  function add(field: Element) {
    const refs = onThisPage()
    if (seen.has(field)) return
    seen.add(field)
    refs.push(new WeakRef(field))
  }
  // What was typed before that is in a field whose value is not the one the server sent.
  for (const field of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')) {
    if (field.value !== field.defaultValue) add(field)
  }
  document.addEventListener('input', ({ target }) => {
    if (target instanceof Element) add(target)
  }, { capture: true, passive: true })
  return () => {
    const refs = onThisPage()
    return { typed: refs.length > 0, fields: refs.map(ref => ref.deref()).filter(field => field !== undefined) }
  }
}

/**
 * Whether `field` is in what the server drew of the part of a page that begins at
 * `first`: one element, or several between the comments Vue sets around them.
 */
export function isInPart(first: Node | null, field: Element): boolean {
  let open = 0
  for (let node: Node | null = first; node; node = node.nextSibling) {
    if (node.contains(field)) return true
    if (node.nodeType === Node.COMMENT_NODE) open += Number(node.nodeValue === '[') - Number(node.nodeValue === ']')
    if (open === 0) return false
  }
  return false
}
