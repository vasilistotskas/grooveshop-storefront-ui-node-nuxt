import type { ContentTocLink } from '@nuxt/ui'

/**
 * The "On this page" list of a blog post, read from the post's own
 * headings.
 *
 * The article body is the editor's HTML, so the headings have no
 * anchors to link to. This gives every `<h2>` and `<h3>` an id of its
 * own (`section-1`, `section-2`, … in reading order) and hands back the
 * list `UContentToc` links to, an `<h3>` nested under the
 * `<h2>` before it. A heading with no words in it gets no entry.
 *
 * The HTML is returned UNSANITISED: the one place that renders it
 * (`Blog/Article.vue`) sanitises it, and an id this adds is plain
 * `section-N`.
 */
const HEADING = /<h([23])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi
const ID_ATTRIBUTE = /\sid\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi

export function anchorHeadings(html: string): { html: string, links: ContentTocLink[] } {
  const links: ContentTocLink[] = []
  let count = 0

  const anchored = html.replace(HEADING, (whole, level: string, attributes: string, inner: string) => {
    const text = htmlToPlainText(inner)
    if (!text) return whole

    count += 1
    const id = `section-${count}`
    const depth = level === '2' ? 2 : 3
    const link: ContentTocLink = { id, depth, text }

    const parent = links.at(-1)
    if (depth === 3 && parent?.depth === 2) {
      parent.children = [...(parent.children ?? []), link]
    }
    else {
      links.push(link)
    }

    return `<h${level}${attributes.replace(ID_ATTRIBUTE, '')} id="${id}">${inner}</h${level}>`
  })

  return { html: anchored, links }
}

/** The `data-builder-slot` value of the marker that places the store's inside-the-article sections. */
export const BLOG_POST_MIDDLE_SLOT = 'blog-post-middle'

const ATTRIBUTE = /([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g

/** True for the `<div>` whose first `data-builder-slot` attribute names the middle slot. */
function isMiddleMarker(tag: string, attributes: string): boolean {
  if (tag !== 'div') return false
  for (const [, name, double, single, bare] of attributes.matchAll(ATTRIBUTE)) {
    if (name?.toLowerCase() === BUILDER_SLOT_ATTRIBUTE) return (double ?? single ?? bare) === BLOG_POST_MIDDLE_SLOT
  }
  return false
}

/**
 * Where the store's inside-the-article sections go: at the post's own
 * marker (`<div data-builder-slot="blog-post-middle">`, dropped with its
 * contents), else before the top-level `<h2>` nearest the middle. Keeps
 * the original markup and anchor ids. If the marker or the nearest heading
 * is nested, or the markup does not balance, splitting there would leave
 * the two fragments unbalanced. Only the first marker at the top level
 * counts: a nested or later one stays in the markup, and
 * `sanitizeRichHtml` removes it when the post is drawn.
 */
export function splitBlogArticle(html: string): { before: string, after: string } | null {
  const middle = html.length / 2
  const open: string[] = []
  let nearest: number | undefined
  let balanced = false
  let marker: { start: number, end?: number } | undefined

  for (const match of html.matchAll(MARKUP_TOKEN)) {
    const [token, closing, name, attributes = ''] = match
    if (!name) continue
    const tag = name.toLowerCase()
    // `<x/>` opens and closes at once, as `hasVisibleContent` reads it
    if (VOID_ELEMENTS.has(tag) || (!closing && attributes.trimEnd().endsWith('/'))) continue
    if (closing) {
      if (open.pop() !== tag) return null
      if (marker && marker.end === undefined && open.length === 0) marker.end = match.index + token.length
      continue
    }
    if (!marker && open.length === 0 && isMiddleMarker(tag, attributes)) marker = { start: match.index }
    if (tag === 'h2' && (nearest === undefined || Math.abs(match.index - middle) < Math.abs(nearest - middle))) {
      nearest = match.index
      balanced = open.length === 0
    }
    open.push(tag)
  }

  if (marker) {
    if (marker.end === undefined) return null
    const before = html.slice(0, marker.start)
    const after = html.slice(marker.end)
    return hasVisibleContent(before) && hasVisibleContent(after) ? { before, after } : null
  }

  if (nearest === undefined || !balanced) return null
  const before = html.slice(0, nearest)
  const after = html.slice(nearest)
  return hasVisibleContent(before) && hasVisibleContent(after) ? { before, after } : null
}
