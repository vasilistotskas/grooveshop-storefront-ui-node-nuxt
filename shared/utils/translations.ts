import { splitDeclarations, withoutStyleComments } from './inlineStyle'

/** Media that shows something only when it has something to load: the attribute it loads from. */
const SOURCE_ATTRIBUTES: Readonly<Record<string, string>> = {
  img: 'src',
  iframe: 'src',
  embed: 'src',
  video: 'src',
  audio: 'src',
  source: 'src',
  object: 'data',
}
/** Elements with no end tag. */
export const VOID_ELEMENTS: ReadonlySet<string> = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
])
/** One token of markup: a comment or declaration, a tag (with its name and attribute text), or text. */
export const MARKUP_TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\?[^>]*>|<(\/?)([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+|</gi
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
/**
 * The attributes of a tag, from the attribute text `MARKUP_TOKEN` captures:
 * names in lower case, a value-less attribute `''`. Names and unquoted values
 * stop where HTML's tokenizer stops them.
 */
export function parseAttributes(attributeText: string): Map<string, string> {
  const attributes = new Map<string, string>()
  for (const [, name, doubleQuoted, singleQuoted, bare] of attributeText.matchAll(ATTRIBUTE)) {
    attributes.set(name!.toLowerCase(), doubleQuoted ?? singleQuoted ?? bare ?? '')
  }
  return attributes
}
/** A character reference: numeric (`&#32;`, `&#x20;`) or one of the named ones that are white space. */
const CHARACTER_REFERENCE = /&(?:#(\d+)|#x([\da-f]+)|(nbsp|ensp|emsp|emsp13|emsp14|numsp|puncsp|thinsp|hairsp|ThinSpace|NewLine|Tab));?/gi
const NAMED_WHITE_SPACE: Readonly<Record<string, string>> = {
  nbsp: '\u00A0',
  ensp: '\u2002',
  emsp: '\u2003',
  emsp13: '\u2004',
  emsp14: '\u2005',
  numsp: '\u2007',
  puncsp: '\u2008',
  thinsp: '\u2009',
  hairsp: '\u200A',
  thinspace: '\u2009',
  newline: '\n',
  tab: '\t',
}

/**
 * The text a browser reads from `data`: the character references that stand
 * for white space decoded, so `&nbsp;`, `&#32;` and `&#x20;` count as the
 * white space they are. Any other reference (`&amp;`) is a character of text
 * either way and is left as written; a numeric one outside Unicode is the
 * replacement character, text too.
 */
function decodeWhiteSpace(data: string): string {
  return data.replace(CHARACTER_REFERENCE, (_, decimal?: string, hex?: string, named?: string) => {
    if (named) return NAMED_WHITE_SPACE[named.toLowerCase()] ?? named
    const codePoint = Number.parseInt((decimal ?? hex)!, decimal ? 10 : 16)
    return codePoint > 0 && codePoint <= 0x10FFFF ? String.fromCodePoint(codePoint) : '\uFFFD'
  })
}

// What hides an element from a reader and the sanitiser keeps: declarations
// of its `style`, and the storefront's own utility classes (Tailwind's).
const HIDING_STYLE = /^(?:display:none|visibility:(?:hidden|collapse)|content-visibility:hidden|opacity:(?:0+(?:\.0*)?|\.0+)%?)$/
const HIDING_CLASSES: ReadonlySet<string> = new Set(['collapse', 'hidden', 'invisible', 'opacity-0', 'sr-only'])

/**
 * Whether a reader never sees what this element holds: the `hidden`
 * attribute, or a hiding style or class. Text moved off the page or drawn in
 * its background's colour is not looked for: no editor writes it by itself.
 */
function hidesContent(attributes: ReadonlyMap<string, string>): boolean {
  if (attributes.has('hidden')) return true
  if ((attributes.get('class') ?? '').split(/\s+/).some(name => HIDING_CLASSES.has(name))) return true
  // The quotes of an attribute's value are stored as references, whose `;` ends no declaration.
  const style = (attributes.get('style') ?? '').replace(/&(?:quot|#34);/g, '"').replace(/&(?:apos|#39);/g, '\'')
  return splitDeclarations(withoutStyleComments(style))
    .some(declaration => HIDING_STYLE.test(declaration.toLowerCase().replace(/\s+/g, '').replace(/!important$/, '')))
}

/**
 * Whether a translated field is WRITTEN: it shows something — text, or
 * media with a source (a size chart can be a page) — rather than markup
 * alone. An editor saves an emptied rich-text field as `""`, `<p></p>` or
 * `<p>&nbsp;</p>`, and parler keeps the key, so a key is no evidence of a
 * document. An element that hides itself (`hidesContent`) shows nothing, nor
 * does its content, a frame's own text is never shown, and an image or frame
 * with no source loads nothing; inline `svg` counts.
 *
 * The same rule as Django's `has_visible_content` (`src/core/utils/sanitize.py`),
 * which fills `translatedLocales` of a content page and of a post: change them together.
 */
export function hasVisibleContent(value: string | null | undefined): value is string {
  if (!value) return false
  // One flag per open element: whether it is hidden. Anything inside an
  // open hidden element is hidden too.
  const open: boolean[] = []
  for (const [token, closing, name, attributeText = ''] of value.matchAll(MARKUP_TOKEN)) {
    if (name === undefined) {
      const isMarkup = token.startsWith('<!') || token.startsWith('<?')
      if (!isMarkup && !open.some(Boolean) && decodeWhiteSpace(token).trim() !== '') return true
      continue
    }
    const tag = name.toLowerCase()
    if (closing) {
      if (!VOID_ELEMENTS.has(tag)) open.pop()
      continue
    }
    const attributes = parseAttributes(attributeText)
    // Hidden by an ancestor, or by the element itself
    const hidden = hidesContent(attributes)
    const source = SOURCE_ATTRIBUTES[tag]
    if (!hidden && !open.some(Boolean) && (tag === 'svg' || (source && (attributes.get(source) ?? '').trim() !== ''))) return true
    // `<x/>` opens and closes at once
    if (!VOID_ELEMENTS.has(tag) && !attributeText.trimEnd().endsWith('/')) open.push(hidden || tag === 'iframe')
  }
  return false
}

/** A letter, a number or a picture (an emoji) that is drawn: the Hangul fillers are letters nobody sees. */
const VISIBLE_WORD = /(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{N}\p{Extended_Pictographic}]/u

/**
 * Whether a plain text has a word, or an emoji, a reader sees. A link's label without one
 * (a space, a no-break space, a zero-width one) is a link nobody can read or
 * name, so it is drawn nowhere and stands for no page: the menus
 * (`navigationItems`) and the content pages the footers list
 * (`useFooterContentPages`) both ask here, and a legal text such a link led to
 * is linked again (`unlinkedFooterPages`).
 */
export const hasVisibleWord = (value: string): boolean => VISIBLE_WORD.test(value)

/**
 * The locales a row's `field` is written in, read from its parler
 * `translations` map — the one answer for every place that states a
 * page's languages (its hreflang set, the sitemap), so a blank
 * translation is left out everywhere rather than in some of them.
 */
export function translatedLocales(
  translations: Readonly<Record<string, Readonly<Record<string, unknown>> | null | undefined>> | null | undefined,
  field: string,
): string[] {
  return Object.entries(translations ?? {})
    .filter(([, translation]) => {
      const value = translation?.[field]
      return typeof value === 'string' && hasVisibleContent(value)
    })
    .map(([code]) => code)
}
