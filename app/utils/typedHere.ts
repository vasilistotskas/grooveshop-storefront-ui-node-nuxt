/** The fields somebody has typed in on the page they are on, from when the app begins to start: `watchTyping` listens, and what it returns answers. */
export function watchTyping(): () => ReadonlySet<Element> {
  let address = window.location.pathname
  // What was typed before that is in a field whose value is not the one the server sent.
  let fields = new Set<Element>([...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].filter(field => field.value !== field.defaultValue))
  function here(): Set<Element> {
    if (address !== window.location.pathname) {
      address = window.location.pathname
      fields = new Set()
    }
    return fields
  }
  document.addEventListener('input', ({ target }) => {
    if (target instanceof Element) here().add(target)
  }, { capture: true, passive: true })
  return here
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
