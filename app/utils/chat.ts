export type ChatSegment
  = | { type: 'text', key: string, text: string }
    | { type: 'products', key: string, event: ShopChatProducts }

/**
 * A message's text and its product lists in the order they happened: each
 * list arrives at a text offset (`at`), and renders after the paragraph
 * that offset falls in. The gateway sends a list the moment its tool
 * returns, before the words that introduce it, so a list at the start of a
 * paragraph's words follows them rather than preceding them. Empty text
 * runs are dropped.
 *
 * Every segment carries a stable `key` so rendered lists keep their
 * component instance as text streams in ahead of them or later lists
 * arrive: a text run is keyed by its start offset (`text-<start>`), and a
 * product list by its arrival position in `products` (`products-<index>`).
 */
export function chatSegments(text: string, products: ShopChatProducts[] = []): ChatSegment[] {
  const segments: ChatSegment[] = []
  let cursor = 0
  const pushText = (end: number) => {
    const run = text.slice(cursor, end)
    if (run.trim() !== '') {
      segments.push({ type: 'text', key: `text-${cursor}`, text: run })
    }
    cursor = end
  }

  const ordered = products
    .map((event, index) => ({ event, index }))
    .toSorted((a, b) => a.event.at - b.event.at)

  for (const { event, index } of ordered) {
    const paragraphEnd = text.indexOf('\n\n', Math.min(event.at, text.length))
    pushText(Math.max(cursor, paragraphEnd === -1 ? text.length : paragraphEnd))
    segments.push({ type: 'products', key: `products-${index}`, event })
  }
  pushText(text.length)
  return segments
}

/**
 * When to try again, as the page's language says it ("in 5 minutes",
 * "σε 5 λεπτά"), from a wait in seconds: seconds under a minute, then
 * minutes, then hours, each rounded up so the shopper never comes back
 * too early.
 */
export function retryWhen(seconds: number, locale: string): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'always' })
  if (seconds < 60) return format.format(Math.ceil(seconds), 'second')
  if (seconds < 3600) return format.format(Math.ceil(seconds / 60), 'minute')
  return format.format(Math.ceil(seconds / 3600), 'hour')
}
