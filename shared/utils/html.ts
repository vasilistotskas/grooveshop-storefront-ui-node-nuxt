/**
 * HTML Content Utilities
 *
 * Generic, reusable utilities for transforming HTML content.
 * Works on both client (Nuxt App) and server (Nitro) due to shared/ auto-import.
 */

import DOMPurify, { type ElementHook } from 'isomorphic-dompurify'

import { buildMediaStreamImageUrl, type MediaStreamVariant } from './mediaStream'
import { parseUrl } from './url'

import {
  EMBED_IFRAME_ATTRS,
  embedPlayerUrl,
  GOOGLE_PRIVACY_POLICY_URL,
  isAllowedEmbedUrl,
  isYouTubeEmbedUrl,
  parseYouTubeEmbed,
  playableVideoIds,
  YOUTUBE_TERMS_URL,
  youTubePosterSource,
  youTubeWatchUrl,
} from './embeds'
import { fnv1a } from './fnv1a'

/**
 * DOMPurify hooks are registered on the module singleton, so this must
 * happen exactly once per process rather than per sanitise call.
 */
let embedHookInstalled = false

function installEmbedOriginHook(): void {
  if (embedHookInstalled) return
  embedHookInstalled = true

  // ``afterSanitizeAttributes`` is the documented place to enforce a
  // URI allow-list (DOMPurify's own demo does exactly this for href /
  // action). It runs after DOMPurify has already normalised the
  // attribute, so what we read here is what would reach the DOM.
  //
  // Note we do NOT use ``ALLOWED_URI_REGEXP`` for this, even though the
  // docs mention it for iframes: that option applies to EVERY URI
  // attribute in the document, so pinning it to the video hosts would
  // also strip every ordinary <a href> and <img src> out of a blog
  // post.
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.nodeName !== 'IFRAME') return
    if (!isAllowedEmbedUrl(node.getAttribute('src'))) {
      node.remove()
    }
  })
}

/**
 * An element of the DOM DOMPurify sanitises in: the browser's, or
 * jsdom's on the server. Named through DOMPurify's own hook type
 * because ``shared/`` is also compiled for the server, where no DOM
 * library is loaded.
 */
type PurifiedElement = Parameters<ElementHook>[0]
type PurifiedNode = PurifiedElement['childNodes'][number]

/** The words around an embedded video, in the page's language. */
export interface RichHtmlVideoTexts {
  /** Accessible name of a player facade's play button. */
  play: string
  /** Accessible name of the link a video that does not play in the page is. */
  watch: string
  /** The line a sighted visitor reads under that link. */
  external: string
  /** The line under a player, with `{terms}` and `{privacy}` where the two links go. */
  notice: string
  terms: string
  privacy: string
  /**
   * On the page editor's canvas, why a video opens on YouTube: for one YouTube
   * marks as Made For Kids, and for one it has not answered about yet.
   * `null` for a visitor, who is told nothing.
   */
  editor: { madeForKids: string, unknown: string } | null
}

export interface RichHtmlOptions {
  videoTexts: RichHtmlVideoTexts
  /**
   * What Django knows of the videos of the texts drawn (`embeddedVideos`
   * of the record that carries them): only one it says is not Made For Kids
   * gets a player.
   */
  embeddedVideos: readonly EmbeddedVideo[]
  /** The store's Media Stream base URL, which serves a video's poster. */
  mediaStreamBaseUrl: string
  /**
   * The store's ``externalLinksNewTab`` preference: every link to a host
   * not in ``storeHosts`` opens in a new tab.
   */
  externalLinksNewTab: boolean
  /** The store's own hosts (``TenantConfig`` domains); a link to one keeps the editor's choice. */
  storeHosts: readonly string[]
  /**
   * The accessible name of an image the visitor can open large, from its
   * alt text, in the page's language; ``null`` where no image opens
   * (``markZoomableImages``). Supplied by ``useHtmlContent()``.
   */
  imageZoomLabel: ((alt: string) => string) | null
  /**
   * Add ``open`` to the first ``details.mce-accordion`` in the body
   * (the store's ``blogFaqFirstOpen`` preference, for blog articles).
   */
  openFirstFaq: boolean
  /**
   * Accessible name of the box a table scrolls in, in the page's language
   * (``wrapTables``).
   */
  tableLabel: string
}

/** The size the browser gives an iframe that states none. */
const DEFAULT_EMBED_WIDTH = 300
const DEFAULT_EMBED_HEIGHT = 150
/** The proportion of a player whose height is a share of a box: a video's. */
const VIDEO_PROPORTION = '16 / 9'

/**
 * YouTube's poster as it fills a facade: the media service picks the source
 * picture for the size asked. A box taller than it is wide (a Short's) asks
 * for a portrait picture, or a landscape one would be blown up to fill it.
 */
const VIDEO_POSTER_VARIANT: Omit<MediaStreamVariant, 'width' | 'height'> = {
  fit: 'cover',
  position: 'center',
  background: 'transparent',
  trimThreshold: 0,
  quality: 80,
  format: 'webp',
}
const LANDSCAPE_POSTER_SIZE = { width: 1280, height: 720 }
const PORTRAIT_POSTER_SIZE = { width: 720, height: 1280 }
/** The class of a facade, and of its player, whose box is taller than it is wide: a renderer that sizes videos 16:9 leaves it out. */
const PORTRAIT_EMBED_CLASS = 'embed-portrait'

/**
 * The CSS length an iframe's ``width`` / ``height`` stands for: a bare
 * number is pixels, `px` and a percentage stay. Anything else is `null`.
 */
function embedLength(value: string | null | undefined): string | null {
  if (!value) return null
  const match = /^(\d+(?:\.\d+)?)(px|%)?$/i.exec(value.trim())
  if (!match) return null
  return `${match[1]}${(match[2] ?? 'px').toLowerCase()}`
}

/** The pixels of a length ``embedLength`` answered, `undefined` for a percentage or none. */
const pixels = (length: string | null): number | undefined =>
  length?.endsWith('px') ? Number.parseFloat(length) : undefined

/** An authored `aspect-ratio` (`9 / 16`, `0.5625`) as width over height, `undefined` for any other value. */
function authoredRatio(value: string): number | undefined {
  const match = /^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/.exec(value)
  return match ? Number(match[1]) / Number(match[2] ?? 1) : undefined
}

/**
 * The CSS that gives a facade the iframe's box and lets `.rich-embed` narrow
 * it to its column: the width, then the box's proportion where the width is in
 * pixels, so a narrower column makes it lower too, else its height. A
 * dimension not given is the iframe's default (300 by 150). The author's own
 * `width` and `height` declarations win over the attributes, as they do on an
 * iframe, and are taken out of the style kept, or they would undo the
 * narrowing. A percentage height, declaration or attribute, is kept as
 * written: it fills a box the author sized around the player (Vimeo's
 * responsive embed code). Where nothing sized that box a percentage of it is
 * no height at all, so it also takes a video's 16:9 as its proportion.
 * `portrait` says the box is known to be taller than it is wide: by an
 * authored `aspect-ratio`, else by its two sizes in pixels.
 */
function embedBox(frame: PurifiedElement): { declarations: string[], portrait: boolean } {
  const authored: Partial<Record<'width' | 'height', string>> = {}
  const kept: string[] = []
  let percentHeight = false
  let ratio: number | undefined
  for (const declaration of splitDeclarations(frame.getAttribute('style') ?? '')) {
    const { property, value } = readDeclaration(declaration)
    if (property === 'aspect-ratio') ratio = authoredRatio(value)
    const length = embedLength(value)
    if (length && (property === 'width' || (property === 'height' && !length.endsWith('%')))) {
      authored[property] = length
      continue
    }
    if (property === 'height' && length) percentHeight = true
    kept.push(declaration)
  }
  const width = authored.width ?? embedLength(frame.getAttribute('width'))
  const height = authored.height ?? embedLength(frame.getAttribute('height'))
  const across = width ? pixels(width) : DEFAULT_EMBED_WIDTH
  const down = pixels(height) ?? DEFAULT_EMBED_HEIGHT
  // A share given as an attribute has no declaration of its own to stay in.
  const share = height?.endsWith('%') ? height : null
  const proportion = percentHeight || share
    ? VIDEO_PROPORTION
    : across && `${across} / ${down}`
  return {
    declarations: [
      width ? `--embed-w: ${width}` : '',
      share ? `--embed-h: ${share}` : '',
      proportion ? `--embed-ratio: ${proportion}` : `--embed-h: ${down}px`,
      ...kept,
    ],
    portrait: ratio === undefined ? !percentHeight && !share && across !== undefined && down > across : ratio < 1,
  }
}

/**
 * The facade an embedded player is replaced with, the size of the iframe,
 * showing a YouTube video's poster. A player that may run is a button that
 * loads it only when pressed (``app/plugins/embed-facade.client.ts``); a
 * YouTube video that may not (`playableVideoIds`) is a link that opens it on
 * YouTube in a new tab, and nothing here ever embeds it. A player any other
 * embed names has no poster we can serve, so its facade is plain.
 *
 * The box is carried as ``--embed-*`` variables (``embedBox``) beside the
 * author's own ``style`` and ``class``, and ``.rich-embed``
 * (``app/assets/css/main.css``) sizes the facade and the player from
 * them, so the video lands exactly where its poster was, never wider than
 * its column. The poster is
 * a background, not an ``<img>``: every renderer styles the images in a
 * body (radius, margins, ``height: auto``), and none of that may reach
 * the poster.
 */
function buildEmbedFacade(
  frame: PurifiedElement,
  src: string,
  plays: boolean,
  options: RichHtmlOptions,
) {
  const box = embedBox(frame)
  const facade = frame.ownerDocument.createElement(plays ? 'button' : 'a')
  facade.className = ['rich-embed', 'embed-facade', box.portrait ? PORTRAIT_EMBED_CLASS : null, frame.getAttribute('class')]
    .filter(Boolean)
    .join(' ')
  if (plays) {
    facade.setAttribute('type', 'button')
    facade.setAttribute('data-embed-src', embedPlayerUrl(src))
    const title = frame.getAttribute('title')
    if (title) facade.setAttribute('data-embed-title', title)
    facade.setAttribute('aria-label', options.videoTexts.play)
  }
  else {
    facade.setAttribute('href', youTubeWatchUrl(src))
    facade.setAttribute('target', '_blank')
    facade.setAttribute('rel', NEW_TAB_REL.join(' '))
    facade.setAttribute('aria-label', options.videoTexts.watch)
  }

  const video = parseYouTubeEmbed(src)
  const poster = video && buildMediaStreamImageUrl(
    options.mediaStreamBaseUrl,
    youTubePosterSource(video.id),
    { ...VIDEO_POSTER_VARIANT, ...(box.portrait ? PORTRAIT_POSTER_SIZE : LANDSCAPE_POSTER_SIZE) },
  )

  facade.setAttribute('style', [
    poster && `background-image: url("${poster}")`,
    ...box.declarations,
  ].filter(Boolean).join('; '))

  const icon = frame.ownerDocument.createElement('span')
  icon.className = 'embed-facade__play'
  icon.setAttribute('aria-hidden', 'true')
  facade.append(icon)

  return facade
}

/** A line under a facade, tied to it as its description. A `span` set as a block: a facade stands inside a paragraph as often as not. */
function describeFacade(
  facade: PurifiedElement,
  id: string,
  className: string,
): PurifiedElement {
  const line = facade.ownerDocument.createElement('span')
  line.id = id
  line.className = className
  facade.setAttribute('aria-describedby', id)
  return line
}

/**
 * The line under a link to YouTube, for the eye: the badge of a poster says
 * it plays, and this one does not. A screen reader has it from the link's own
 * name, so the line is hidden from it.
 */
function buildExternalNote(facade: PurifiedElement, text: string): PurifiedElement {
  const line = facade.ownerDocument.createElement('span')
  line.className = 'embed-external'
  line.setAttribute('aria-hidden', 'true')
  line.textContent = text
  return line
}

/** The line under a player: it plays from YouTube, whose terms and Google's privacy policy apply. */
function buildVideoNotice(
  facade: PurifiedElement,
  id: string,
  texts: RichHtmlVideoTexts,
): PurifiedElement {
  const line = describeFacade(facade, id, 'embed-terms')
  const link = (href: string, label: string) => {
    const anchor = facade.ownerDocument.createElement('a')
    anchor.setAttribute('href', href)
    anchor.setAttribute('target', '_blank')
    anchor.setAttribute('rel', NEW_TAB_REL.join(' '))
    anchor.textContent = label
    return anchor
  }
  for (const part of texts.notice.split(/(\{terms\}|\{privacy\})/)) {
    if (part === '{terms}') line.append(link(YOUTUBE_TERMS_URL, texts.terms))
    else if (part === '{privacy}') line.append(link(GOOGLE_PRIVACY_POLICY_URL, texts.privacy))
    else if (part) line.append(part)
  }
  return line
}

/**
 * Turn every embedded player under ``root`` into a facade: a player contacts
 * its host as soon as it loads, so none loads before the visitor asks for it,
 * and a YouTube video that may not play in the page never does. The sanitiser
 * has already removed any iframe on another origin. `key` sets the ids of
 * this body's descriptions apart from another's.
 */
function replaceEmbeds(root: PurifiedElement, options: RichHtmlOptions, key: string): void {
  const playable = playableVideoIds(options.embeddedVideos)
  const statuses = new Map(options.embeddedVideos.map(video => [video.videoId, video.madeForKids]))
  for (const [index, frame] of [...root.querySelectorAll('iframe')].entries()) {
    const src = frame.getAttribute('src')
    if (!src) continue
    const youTube = isYouTubeEmbedUrl(src)
    const video = parseYouTubeEmbed(src)
    const plays = !youTube || (video !== null && playable.has(video.id))
    const facade = buildEmbedFacade(frame, src, plays, options)
    const lines: PurifiedElement[] = []
    if (youTube && plays) {
      lines.push(buildVideoNotice(facade, `video-notice-${key}-${index}`, options.videoTexts))
    }
    else if (!plays) {
      lines.push(buildExternalNote(facade, options.videoTexts.external))
      if (options.videoTexts.editor) {
        const note = describeFacade(facade, `video-note-${key}-${index}`, 'embed-note')
        note.textContent = video && statuses.get(video.id) === true
          ? options.videoTexts.editor.madeForKids
          : options.videoTexts.editor.unknown
        lines.push(note)
      }
    }
    // A facade that fills a wrapper would lie over the lines too, and their
    // links could not be pressed: they go after the wrapper.
    const wrapper = filledWrapper(frame, root)
    frame.replaceWith(facade, ...(wrapper ? [] : lines))
    wrapper?.after(...lines)
  }
}

/**
 * Make every image the visitor can open large a button of its own: in the
 * tab order, named from its alt text, announced as opening a dialog. The
 * markup is static and never hydrated, so the keyboard reaches it only
 * through these attributes; ``app/plugins/article-image.client.ts`` opens
 * the images that carry ``aria-haspopup="dialog"`` (``ZOOMABLE_IMAGE``) on a
 * click, Enter or Space. An image inside a link follows the link.
 */
function markZoomableImages(root: PurifiedElement, options: RichHtmlOptions): void {
  const label = options.imageZoomLabel
  if (!label) return
  for (const image of root.querySelectorAll('img')) {
    if (!image.getAttribute('src') || image.closest('a')) continue
    image.setAttribute('tabindex', '0')
    image.setAttribute('role', 'button')
    image.setAttribute('aria-haspopup', 'dialog')
    image.setAttribute('aria-label', label(image.getAttribute('alt')?.trim() ?? ''))
  }
}

/** An image ``markZoomableImages`` made a button that opens it large. */
export const ZOOMABLE_IMAGE = 'img[aria-haspopup="dialog"]'

/**
 * True when ``html``, drawn, shows a TinyMCE FAQ accordion
 * (``details.mce-accordion``). Used when a blog post is split around middle
 * sections so the second half opens its first accordion only when the first
 * half showed one.
 */
export function hasFaqAccordion(html: string): boolean {
  return drawnBody(html).querySelector('details.mce-accordion') !== null
}

/**
 * The ids of the YouTube videos ``html``, drawn, plays in the page: one per
 * iframe ``parseYouTubeEmbed`` reads that ``sanitizeRichHtml`` turns into the
 * play button (`playableVideoIds`). A video that only links to YouTube is not
 * embedded on the page.
 */
export function youTubeVideoIds(html: string, embeddedVideos: readonly EmbeddedVideo[]): Set<string> {
  const playable = playableVideoIds(embeddedVideos)
  const ids = new Set<string>()
  for (const frame of drawnBody(html).querySelectorAll('iframe')) {
    const video = parseYouTubeEmbed(frame.getAttribute('src'))
    if (video && playable.has(video.id)) ids.add(video.id)
  }
  return ids
}

/**
 * Open the first FAQ accordion (``details.mce-accordion``) in an article
 * body when the store asks for it (``TenantConfig.preferences.blogFaqFirstOpen``).
 * The editor saves every accordion collapsed and Django's sanitiser does
 * not allow ``open``. Only the first accordion opens; every other stays
 * closed.
 *
 * Run on the sanitised tree, after DOMPurify has finished.
 */
function openFirstFaqAccordion(root: PurifiedElement, options: RichHtmlOptions): void {
  if (!options.openFirstFaq) return
  root.querySelector('details.mce-accordion')?.setAttribute('open', '')
}

/**
 * Put every table in a box of its own, so a table wider than the column
 * scrolls inside it instead of widening the page. Its words stay whole: a
 * table squeezed into a phone's width by breaking them was unreadable
 * (a three-column privacy table at 390px, a letter to a line). The box is
 * in the tab order and named, since a scrolling region a keyboard cannot
 * reach fails WCAG 2.1 AA and the merchant's HTML carries no ``tabindex``.
 * A ``group``, not a ``region``: a page with two tables would repeat a
 * landmark's name.
 */
function wrapTables(root: PurifiedElement, options: RichHtmlOptions): void {
  for (const table of root.querySelectorAll('table')) {
    const box = table.ownerDocument.createElement('div')
    box.className = 'rich-table'
    box.setAttribute('tabindex', '0')
    box.setAttribute('role', 'group')
    box.setAttribute('aria-label', options.tableLabel)
    table.replaceWith(box)
    box.append(table)
  }
}

/**
 * Inline declarations a body may not keep: the typeface (``font-family``
 * and the ``font`` shorthand that carries one) and Word's ``mso-*``
 * properties, which no browser reads.
 *
 * Text pasted from Word arrives as ``<span style="font-family: Roboto;
 * mso-ansi-language: EL">``. The store sets its own faces, and a span
 * naming another one downloads that face mid-render and reflows the
 * paragraph around it when it swaps in (CLS 0.115 on webside's post 23).
 * The author's size, colour, alignment and spacing stay.
 */
const FORBIDDEN_STYLE_PROPERTY_RE = /^(?:font|font-family|mso-.*)$/i

/** Word's paragraph and comment classes (``MsoNormal``, ``msocomanchor``). */
const WORD_CLASS_RE = /^mso/i

/**
 * Content a link can draw instead of text: an image, an icon, a player.
 * It names the link only when it carries a name of its own (``linkMedia``).
 */
const LINK_MEDIA_SELECTOR = 'img, svg, video, audio, iframe, canvas'

/**
 * The declarations of an inline ``style``, split on the semicolons that
 * end one: not those inside a string or a ``url(...)``.
 */
function splitDeclarations(style: string): string[] {
  const declarations: string[] = []
  let depth = 0
  let quote = ''
  let start = 0
  for (let i = 0; i < style.length; i++) {
    const char = style[i]
    if (quote) {
      if (char === '\\') i++
      else if (char === quote) quote = ''
    }
    else if (char === '"' || char === '\'') quote = char
    else if (char === '(') depth++
    else if (char === ')') depth = Math.max(0, depth - 1)
    else if (char === ';' && depth === 0) {
      declarations.push(style.slice(start, i))
      start = i + 1
    }
  }
  declarations.push(style.slice(start))
  return declarations.map(declaration => declaration.trim()).filter(Boolean)
}

/** A declaration's property, lower-cased, and its value without ``!important``. */
function readDeclaration(declaration: string): { property: string, value: string } {
  const colon = declaration.indexOf(':')
  return {
    property: declaration.slice(0, colon).trim().toLowerCase(),
    value: declaration.slice(colon + 1).replace(/!\s*important\s*$/i, '').trim().toLowerCase(),
  }
}

/** True when ``element``'s inline style gives it one of ``positions``; the last declaration wins, as in CSS. */
function isPositioned(element: PurifiedElement, positions: readonly string[]): boolean {
  const declared = splitDeclarations(element.getAttribute('style') ?? '')
    .map(readDeclaration)
    .findLast(({ property }) => property === 'position')
  return declared !== undefined && positions.includes(declared.value)
}

/** The positions that take a box out of the flow, so it lies over what follows it. */
const OUT_OF_FLOW = ['absolute', 'fixed']

/**
 * The box that a frame laid over what follows it is laid out in: responsive
 * embed codes take the frame, or a box around it, out of the flow, and size a
 * positioned box around that to the video's proportion. From whatever is out
 * of the flow, the frame or an ancestor below ``root``, this climbs to the
 * nearest positioned box, and on while that one is out of the flow too.
 */
function filledWrapper(frame: PurifiedElement, root: PurifiedElement): PurifiedElement | null {
  let wrapper: PurifiedElement | null = null
  let laidOver = false
  for (let node: PurifiedElement | null = frame; node && node !== root; node = node.parentElement) {
    const outOfFlow = isPositioned(node, OUT_OF_FLOW)
    if (laidOver && (outOfFlow || isPositioned(node, ['relative', 'sticky']))) {
      wrapper = node
      laidOver = outOfFlow
    }
    else if (outOfFlow) {
      laidOver = true
    }
  }
  return wrapper
}

/**
 * ``style`` without the declarations ``FORBIDDEN_STYLE_PROPERTY_RE``
 * names, or ``undefined`` when it has none: a style with nothing to drop
 * stays exactly as the author wrote it.
 */
function stripForbiddenDeclarations(style: string): string | undefined {
  const declarations = splitDeclarations(style)
  const kept = declarations.filter((declaration) => {
    const property = declaration.slice(0, declaration.indexOf(':')).trim()
    return !FORBIDDEN_STYLE_PROPERTY_RE.test(property)
  })
  return kept.length === declarations.length ? undefined : kept.join('; ')
}

/** ``classes`` without Word's, or ``undefined`` when it has none. */
function stripWordClasses(classes: string): string | undefined {
  const names = classes.split(/\s+/).filter(Boolean)
  const kept = names.filter(name => !WORD_CLASS_RE.test(name))
  return kept.length === names.length ? undefined : kept.join(' ')
}

/**
 * True only while ``sanitizeRichHtml`` runs: the hooks below sit on the
 * DOMPurify singleton, and its other callers (the TOTP QR code's SVG)
 * must come out untouched. ``sanitize`` is synchronous, so the flag
 * cannot leak into another call.
 */
let cleaningRichText = false
let wordCleanupHooksInstalled = false

function installWordCleanupHooks(): void {
  if (wordCleanupHooksInstalled) return
  wordCleanupHooksInstalled = true

  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    if (!cleaningRichText) return
    const value = data.attrName === 'style'
      ? stripForbiddenDeclarations(data.attrValue)
      : data.attrName === 'class' ? stripWordClasses(data.attrValue) : undefined
    if (value === undefined) return
    data.attrValue = value
    if (!value) data.keepAttr = false
  })
}

/**
 * The attribute that marks an element as a place for the store's builder
 * sections (`<div data-builder-slot="blog-post-middle">` in a blog post).
 * `splitBlogArticle` reads it; `sanitizeRichHtml` removes every element that
 * carries it, so no marker reaches a page.
 */
export const BUILDER_SLOT_ATTRIBUTE = 'data-builder-slot'

/**
 * Removed from the sanitised tree, not inside a DOMPurify hook: a hook runs
 * before DOMPurify's clobbering check, and in a browser a form's named
 * fields override its methods (`<form><input name="remove">`), so a call on
 * a node there can throw. DOMPurify has dropped such names by now.
 */
function removeSlotMarkers(body: PurifiedElement): void {
  for (const marker of body.querySelectorAll(`[${BUILDER_SLOT_ATTRIBUTE}]`)) marker.remove()
}

const hasText = (value: string | null | undefined): boolean => Boolean(value?.trim())

const isHiddenFromReaders = (element: PurifiedElement): boolean =>
  element.getAttribute('aria-hidden') === 'true' || element.hasAttribute('hidden')

/** The text a reader gets from ``node``: its text, without what is hidden from assistive technology. */
function readableText(node: PurifiedNode): string {
  if (node.nodeType === 3) return node.textContent ?? ''
  if (node.nodeType !== 1 || isHiddenFromReaders(node as PurifiedElement)) return ''
  return [...node.childNodes].map(readableText).join('')
}

/** True when ``media`` supplies a name: a non-empty ``alt`` (images), ``aria-label`` or ``title``. */
function mediaNamesLink(media: PurifiedElement): boolean {
  const role = media.getAttribute('role')
  if (role === 'presentation' || role === 'none' || isHiddenFromReaders(media)) return false
  return (media.tagName === 'IMG' && hasText(media.getAttribute('alt')))
    || hasText(media.getAttribute('aria-label'))
    || hasText(media.getAttribute('title'))
}

/**
 * Whether ``anchor`` has an accessible name, by the sources of W3C ACT
 * rule c487ae in order: ``aria-labelledby`` (only ids that resolve, in
 * this fragment, to an element with text), ``aria-label``, its content (text, or media
 * that names itself: a decorative ``alt=""`` image does not), then ``title``.
 */
function linkHasName(anchor: PurifiedElement, root: PurifiedElement): boolean {
  const labelledBy = anchor.getAttribute('aria-labelledby')?.split(/\s+/).filter(Boolean) ?? []
  if (labelledBy.length) {
    for (const element of root.querySelectorAll('[id]')) {
      if (labelledBy.includes(element.id) && hasText(element.textContent)) return true
    }
  }
  return hasText(anchor.getAttribute('aria-label'))
    || hasText(readableText(anchor))
    || [...anchor.querySelectorAll(LINK_MEDIA_SELECTOR)].some(mediaNamesLink)
    || hasText(anchor.getAttribute('title'))
}

/**
 * Clean the links an editor leaves in a body: one decision per anchor, by
 * its accessible name and its target.
 *
 * - A link (``href``) with a name stays.
 * - Any other anchor is not a link to keep: with no ``href`` it goes
 *   nowhere (a Word comment reference, a half-made link); with an ``href``
 *   but no name (whitespace, ``&nbsp;``, a decorative image, Word's empty
 *   comment marker to ``#_msocom_<n>``) it is a keyboard stop that
 *   announces nothing. It is unwrapped, so its content stays and a
 *   decorative image or the spacing between two words is not lost.
 * - If it is also the target of an in-page link (``id``, or the legacy
 *   ``name``: Word's ``<a id="_Toc1">``), the target stays as a ``span``
 *   with that ``id``, so ``#_Toc1`` still jumps there and no href-less
 *   anchor is left for Lighthouse ``crawlable-anchors``.
 *
 * Run on the sanitised tree, like the embed facades, not inside a hook
 * while DOMPurify is walking it.
 */
function cleanAnchors(root: PurifiedElement): void {
  for (const anchor of root.querySelectorAll('a')) {
    if (anchor.hasAttribute('href') && linkHasName(anchor, root)) continue
    const target = anchor.getAttribute('id') || anchor.getAttribute('name')
    if (target) {
      const place = anchor.ownerDocument.createElement('span')
      place.id = target
      place.append(...anchor.childNodes)
      anchor.replaceWith(place)
    }
    else {
      anchor.replaceWith(...anchor.childNodes)
    }
  }
}

/** A host as the store names it: lower case, without a leading ``www.`` (redirected to the bare host). */
const bareHost = (host: string): string => host.toLowerCase().replace(/^www\./, '')

/** True for an absolute http(s) link to a host that is not one of the store's own. */
function linksElsewhere(href: string | null, storeHosts: ReadonlySet<string>): boolean {
  const url = href ? parseUrl(href) : undefined
  if (!url) return false
  return (url.protocol === 'http:' || url.protocol === 'https:') && !storeHosts.has(bareHost(url.hostname))
}

const NEW_TAB_REL = ['noopener', 'noreferrer'] as const

/**
 * Where each link opens. DOMPurify keeps ``target`` only because it is
 * added to its allow-list, and its threat model asks for ``noopener``
 * downstream: so the only value kept is ``_blank`` (the editor's "open in
 * a new tab"), only on a link, and always with ``rel="noopener
 * noreferrer"``, whatever ``rel`` the body carried. With the store's
 * ``externalLinksNewTab`` preference on, a link to another host opens in
 * a new tab too; a link to the store's own hosts, or a relative one, keeps
 * what the editor chose.
 *
 * Run on the sanitised tree, after ``cleanAnchors``.
 */
function setLinkTargets(root: PurifiedElement, options: RichHtmlOptions): void {
  for (const element of root.querySelectorAll('[target]')) {
    if (element.tagName !== 'A' || element.getAttribute('target')!.toLowerCase() !== '_blank') {
      element.removeAttribute('target')
    }
  }
  const storeHosts = new Set(options.storeHosts.filter(Boolean).map(bareHost))
  for (const anchor of root.querySelectorAll('a[href]')) {
    if (options.externalLinksNewTab && linksElsewhere(anchor.getAttribute('href'), storeHosts)) {
      anchor.setAttribute('target', '_blank')
    }
    if (!anchor.hasAttribute('target')) continue
    anchor.setAttribute('target', '_blank')
    const rel = new Set(anchor.getAttribute('rel')?.split(/\s+/).filter(Boolean))
    for (const token of NEW_TAB_REL) rel.add(token)
    anchor.setAttribute('rel', [...rel].join(' '))
  }
}

/**
 * The ``<body>`` every drawing of ``html`` starts from: parsed and cleaned by
 * DOMPurify, its slot markers removed with their contents. What a check says
 * the page draws is read here, by the parser that draws it, before
 * ``sanitizeRichHtml`` rewrites anything.
 */
function drawnBody(html: string): PurifiedElement {
  installEmbedOriginHook()
  installWordCleanupHooks()

  // ``RETURN_DOM`` hands back the sanitised ``<body>``, so the facades
  // are built on the clean tree, after every hook has run, rather than
  // by swapping nodes inside a hook while DOMPurify is walking them.
  // DOMPurify types that ``<body>`` only as a ``Node``.
  cleaningRichText = true
  let body: PurifiedElement
  try {
    body = DOMPurify.sanitize(html, {
      ADD_TAGS: ['iframe'],
      // ``target`` for the editor's "open in a new tab": DOMPurify's
      // default list leaves it out, and ``setLinkTargets`` keeps only
      // ``_blank`` on a link, with ``noopener noreferrer``.
      ADD_ATTR: [...EMBED_IFRAME_ATTRS, 'target'],
      // Belt and braces: ``srcdoc`` is not in the default allow-list and
      // is not added above, but forbidding it explicitly means a future
      // widening of ADD_ATTR cannot quietly let it back in.
      // ``data-embed-src`` is what makes a facade play
      // (``embed-facade.client.ts``), so only ``replaceEmbeds`` may set
      // it: an authored one would skip its check.
      FORBID_ATTR: ['srcdoc', 'data-embed-src'],
      RETURN_DOM: true,
    }) as PurifiedElement
  }
  finally {
    cleaningRichText = false
  }
  removeSlotMarkers(body)
  return body
}

/**
 * Sanitise admin-authored rich text for rendering with ``v-html``.
 *
 * Use this for EVERY WYSIWYG field — blog bodies, product
 * descriptions, CMS rich-text sections — through
 * ``useHtmlContent().sanitize``, which supplies ``options``. A bare
 * ``DOMPurify.sanitize(html)`` silently drops embedded video, because
 * ``iframe`` is not in DOMPurify's default allow-list; that is why
 * videos rendered in the Django admin's TinyMCE editor and vanished on
 * the storefront.
 *
 * Video embeds are permitted, but only from
 * ``EMBED_IFRAME_ORIGINS`` and never with ``srcdoc`` — an iframe from
 * an arbitrary origin, or one carrying its own inline document, is the
 * reason DOMPurify forbids the tag by default. Every embed becomes a
 * click-to-load facade: a player weighs 0.5 MB of script per video and
 * contacts its host the moment it loads, before the visitor has answered
 * the cookie banner.
 *
 * Text pasted from Word loses what only Word reads or what overrides the
 * store's typeface (``FORBIDDEN_STYLE_PROPERTY_RE``), its ``Mso*``
 * classes and its comment links; every body also loses its empty links
 * and keeps the text of a link with no ``href`` (``cleanAnchors``).
 *
 * An element carrying ``BUILDER_SLOT_ATTRIBUTE`` is removed with its
 * contents: it is a marker for the page builder, never content.
 */
export function sanitizeRichHtml(
  html: string | null | undefined,
  options: RichHtmlOptions,
): string {
  if (!html) return ''

  const body = drawnBody(html)
  cleanAnchors(body)
  setLinkTargets(body, options)
  replaceEmbeds(body, options, `${fnv1a(html, 0x811C9DC5).toString(36)}`)
  wrapTables(body, options)
  markZoomableImages(body, options)
  openFirstFaqAccordion(body, options)
  return body.innerHTML
}

/**
 * Configuration for image optimization in HTML content
 */
export interface HtmlImageOptimizationConfig {
  /** Full origin URL for media stream service (e.g., 'http://localhost:3003') */
  mediaStreamOrigin: string
  /** Path prefix for media stream (e.g., '/media_stream-image') */
  mediaStreamPath: string
  /** Allowed source domains that should be transformed */
  allowedDomains: string[]
  /**
   * Widest CSS width, in px, the images are ever shown at. The 1x
   * candidate is requested at this width (or the author's smaller
   * `width`) and the 2x candidate at twice it. Media stream never
   * upscales, so a smaller source simply comes back at its own size.
   */
  maxWidth?: number
  /** Default image format (avif, webp, etc.) */
  format?: string
  /** Default image quality (1-100) for a non-AVIF format: AVIF is always requested at the service's ceiling */
  quality?: number
  /** Default fit mode */
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside'
  /** Default position for cropping */
  position?: string
  /** Default background color */
  background?: string
  /** Trim threshold */
  trimThreshold?: number
  /** Add loading="lazy" to images without loading attribute */
  addLazyLoading?: boolean
  /** Add decoding="async" to images */
  addAsyncDecoding?: boolean
}

/**
 * Widest frame the storefront lays rich text out in: `--container-8xl`
 * (`--ui-container`) in `app/assets/css/main.css`. The default bound for
 * every body that has no narrower column of its own.
 */
export const PAGE_CONTENT_MAX_WIDTH = 1440

/**
 * The blog article column: `minmax(0, 44rem)` in `Storefront/BlogPost.vue`.
 */
export const ARTICLE_COLUMN_MAX_WIDTH = 704

/**
 * The webside blog article column: `max-w-2xl` (42rem) around the
 * body in `variants/webside/Storefront/BlogPost.vue`. Bounding its images
 * by the page frame instead requested every inline image at 1440px on
 * every device, twice the column, and a post with a dozen uncached images
 * exhausted the media service's encoders.
 */
export const WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH = 672

/**
 * Pixel-density candidates emitted per image. 3x is deliberately absent:
 * the media service is CPU-bound and a third candidate buys little.
 */
const IMAGE_DENSITIES = [1, 2] as const

/**
 * Default configuration for image optimization.
 *
 * Media stream reads a `0` width or height as "unconstrained on that axis";
 * both `0` encodes the full-size original. Rich-text images always carry a
 * width, never both `0`. `fit` applies to an image with an authored box;
 * one bounded by width alone is requested with `inside` (see
 * {@link transformImgTag}).
 */
export const defaultHtmlImageConfig: Required<HtmlImageOptimizationConfig> = {
  mediaStreamOrigin: '',
  mediaStreamPath: '/media_stream-image',
  allowedDomains: [],
  maxWidth: PAGE_CONTENT_MAX_WIDTH,
  format: 'avif',
  quality: 80,
  fit: 'contain',
  position: 'entropy',
  background: 'transparent',
  trimThreshold: 0,
  addLazyLoading: true,
  addAsyncDecoding: true,
}

/**
 * Parsed image attributes from an HTML img tag
 */
export interface ParsedImageAttributes {
  src: string
  width?: number
  height?: number
  /** A `width` written as a share of the column (`"100%"` → 100), clamped to 100 */
  widthPercent?: number
  /**
   * The file's real size in pixels, from `data-natural-width` /
   * `data-natural-height`, which the API records on save for an upload in
   * the store's own media. Both present, or neither.
   */
  naturalWidth?: number
  naturalHeight?: number
  alt?: string
  loading?: string
  decoding?: string
  [key: string]: string | number | undefined
}

/**
 * Parse a dimension value (width/height) from an img tag
 * Returns undefined for percentage values, auto, or invalid values
 */
function parseDimensionValue(value: string | undefined): number | undefined {
  if (!value) return undefined

  const trimmedValue = value.trim()

  // Skip percentage values (e.g., "100%", "50%")
  if (trimmedValue.includes('%')) return undefined

  // Skip 'auto' or other non-numeric values
  if (trimmedValue === 'auto' || trimmedValue === 'inherit') return undefined

  // Skip values with units other than px (em, rem, vw, vh, etc.)
  if (/[a-z]/i.test(trimmedValue.replace('px', ''))) return undefined

  // Parse numeric value (handles "800", "800px", etc.)
  const numValue = Number.parseInt(trimmedValue, 10)

  // Only return if it's a valid positive number and reasonably sized
  // Skip very small values that are likely not actual pixel dimensions
  if (!Number.isNaN(numValue) && numValue > 50) {
    return numValue
  }

  return undefined
}

/**
 * Parse a percentage `width` ("100%", "50%"), as TinyMCE's image dialog
 * writes it. Returns the percentage, at most 100, or undefined.
 */
function parsePercentageValue(value: string | undefined): number | undefined {
  const match = value?.trim().match(/^(\d+(?:\.\d+)?)%$/)
  if (!match?.[1]) return undefined
  const percent = Number.parseFloat(match[1])
  return percent > 0 ? Math.min(percent, 100) : undefined
}

/**
 * Parse attributes from an img tag string
 */
export function parseImgAttributes(imgTag: string): ParsedImageAttributes {
  const attrs: ParsedImageAttributes = { src: '' }

  // Match all attributes: name="value" or name='value' or name=value
  const attrRegex = /([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|(\S+)))?/g
  let match

  while ((match = attrRegex.exec(imgTag)) !== null) {
    const [, name, doubleQuoted, singleQuoted, unquoted] = match
    if (!name) continue

    const value = doubleQuoted ?? singleQuoted ?? unquoted ?? ''

    if (name === 'width' || name === 'height') {
      const numValue = parseDimensionValue(value)
      if (numValue !== undefined) {
        attrs[name] = numValue
      }
      else if (name === 'width') {
        attrs.widthPercent = parsePercentageValue(value)
      }
    }
    else {
      attrs[name] = value
    }
  }

  const naturalWidth = Number.parseInt(String(attrs['data-natural-width']), 10)
  const naturalHeight = Number.parseInt(String(attrs['data-natural-height']), 10)
  if (naturalWidth > 0 && naturalHeight > 0) {
    attrs.naturalWidth = naturalWidth
    attrs.naturalHeight = naturalHeight
  }

  return attrs
}

/**
 * Strip a Cloudflare Image Resizing prefix from a path.
 *
 * CF serves transforms at `/cdn-cgi/image/<options>/<source-path>`, and
 * an editor pasting an image URL copied off a rendered page stores that
 * whole thing as the `src` in TinyMCE. `/cdn-cgi/` is a reserved
 * Cloudflare namespace — it is never a real asset path — so recovering
 * the source path is unambiguous.
 *
 * Without this, the media-stream URL builder kept the prefix and asked
 * the image service for `/media_stream-image/cdn-cgi/image/format=webp/
 * media/...`, which 404s (Ahrefs "Image broken" / "Page has broken
 * image"). Normalising here fixes already-stored content as well as
 * anything pasted later, so no data migration is needed.
 */
export function stripCloudflareImagePrefix(path: string): string {
  const match = path.match(/^\/cdn-cgi\/image\/[^/]+\/(.*)$/)
  return match?.[1] ? `/${match[1]}` : path
}

/**
 * Extract the path portion from a URL, stripping any origin
 */
export function extractPathFromUrl(url: string): string {
  // If it's already a relative path (starts with / but not //), return as-is
  if (url.startsWith('/') && !url.startsWith('//')) {
    return url
  }

  // If it starts with 'media/' (relative without leading slash), add the slash
  if (url.startsWith('media/')) {
    return `/${url}`
  }

  // Handle full URLs with protocol (http:// or https://)
  if (url.startsWith('http://') || url.startsWith('https://')) {
    // Find the first slash after the protocol and host
    const protocolEnd = url.indexOf('://') + 3
    const pathStart = url.indexOf('/', protocolEnd)
    if (pathStart !== -1) {
      return url.slice(pathStart)
    }
    // URL has no path, return root
    return '/'
  }

  // Handle protocol-relative URLs (//host/path)
  if (url.startsWith('//')) {
    const pathStart = url.indexOf('/', 2)
    if (pathStart !== -1) {
      return url.slice(pathStart)
    }
    return '/'
  }

  // Try to parse as URL to extract pathname (fallback for other protocols)
  try {
    const parsed = new URL(url)
    return parsed.pathname
  }
  catch {
    // If all parsing fails, return as-is with leading slash
    return url.startsWith('/') ? url : `/${url}`
  }
}

/**
 * Build a media stream optimized URL
 */
export function buildMediaStreamUrl(
  src: string,
  config: Required<HtmlImageOptimizationConfig>,
  overrides?: Partial<{
    width: number
    height: number
    format: string
    quality: number
    fit: string
    position: string
    background: string
    trimThreshold: number
  }>,
): string {
  // 0 leaves that axis unconstrained (see defaultHtmlImageConfig)
  const width = overrides?.width || 0
  const height = overrides?.height || 0
  const format = overrides?.format || config.format
  const quality = overrides?.quality || config.quality
  const fit = overrides?.fit || config.fit
  const position = overrides?.position || config.position
  const background = overrides?.background || config.background
  const trimThreshold = overrides?.trimThreshold || config.trimThreshold

  // Extract just the path from the source URL (strips any origin)
  let imagePath = extractPathFromUrl(src)

  // Safety check: ensure imagePath doesn't contain a protocol (shouldn't happen, but just in case)
  if (imagePath.includes('://')) {
    const match = imagePath.match(/https?:\/\/[^/]+(\/.*)/)
    if (match?.[1]) {
      imagePath = match[1]
    }
  }

  // Ensure path starts with /
  if (!imagePath.startsWith('/')) {
    imagePath = `/${imagePath}`
  }

  // A CF Image Resizing prefix would otherwise be handed to the media
  // stream as if it were part of the object key.
  imagePath = stripCloudflareImagePrefix(imagePath)

  // No origin configured: a root-relative URL on the page's own host.
  const baseUrl = `${config.mediaStreamOrigin.replace(/\/$/, '')}${config.mediaStreamPath}`

  return buildMediaStreamImageUrl(baseUrl, imagePath, {
    width,
    height,
    fit,
    position,
    background,
    trimThreshold,
    quality,
    format,
  })
}

/**
 * Check if an image source should be transformed
 */
export function shouldTransformImage(
  src: string,
  config: Required<HtmlImageOptimizationConfig>,
): boolean {
  // Skip if already using media stream path (already optimized)
  if (src.includes('media_stream')) return false

  // Skip data URLs
  if (src.startsWith('data:')) return false

  // Skip SVGs (they don't benefit from raster optimization)
  if (src.endsWith('.svg')) return false

  // Skip if the URL is from the media stream origin (already served by media stream)
  if (config.mediaStreamOrigin && src.startsWith(config.mediaStreamOrigin)) {
    // But only skip if it's already an optimized URL (contains media_stream path)
    // If it's just a raw file on the media stream origin, we should transform it
    if (!src.includes(config.mediaStreamPath)) {
      return true // Transform raw files on media stream origin
    }
    return false
  }

  // Check if it's from an allowed domain
  if (config.allowedDomains.length > 0) {
    return config.allowedDomains.some((domain) => {
      return src.startsWith(domain)
        || src.startsWith(`//${domain.replace(/^https?:\/\//, '')}`)
    })
  }

  // If no domains specified, transform relative URLs or media paths
  return src.startsWith('/') || src.startsWith('media/')
}

/**
 * Transform a single img tag to use optimized URL
 */
export function transformImgTag(
  imgTag: string,
  config: Required<HtmlImageOptimizationConfig>,
): string {
  const attrs = parseImgAttributes(imgTag)

  if (!attrs.src || !shouldTransformImage(attrs.src, config)) {
    return imgTag
  }

  // Request no wider than the column the image is shown in: the author's
  // width when it is smaller, the author's share of the bound for a
  // percentage width, the bound otherwise. Height is only sent together
  // with an authored width, scaled to the same ratio, so the requested box
  // keeps the author's aspect (`config.fit`). Otherwise it stays 0 and the
  // width is only a bound: `inside` returns the source at its own aspect,
  // never enlarged. `contain` means "fill this box", and with one axis it
  // padded a narrower source out to the full bound — webside's 517px
  // description images came back 1440x388 with the photo a third of the
  // width (2026-10-14).
  const columnShare = !attrs.width && attrs.widthPercent ? attrs.widthPercent / 100 : 1
  const width = Math.min(attrs.width || Math.round(config.maxWidth * columnShare), config.maxWidth)
  const heightPerWidth = attrs.width && attrs.height ? attrs.height / attrs.width : 0
  const fit = heightPerWidth ? config.fit : 'inside'
  // The file's own width bounds every candidate: the media service never
  // enlarges, so asking for more only names a duplicate.
  const candidateWidths = [...new Set(IMAGE_DENSITIES.map(density =>
    Math.min(width * density, attrs.naturalWidth ?? Number.POSITIVE_INFINITY),
  ))]
  const candidates = candidateWidths.map((candidateWidth) => {
    return {
      width: candidateWidth,
      url: buildMediaStreamUrl(attrs.src, config, {
        width: candidateWidth,
        height: Math.round(candidateWidth * heightPerWidth),
        fit,
      }),
    }
  })

  // Any srcset/sizes the editor wrote would compete with ours
  let newTag = imgTag.replace(/\s+(?:srcset|sizes)=(?:"[^"]*"|'[^']*'|\S+)/gi, '')

  // The 2x candidate only with an authored width: that attribute fixes the
  // rendered size. Without it, a source narrower than the bound comes back
  // at its own pixels for both candidates (media stream never upscales), and
  // a retina screen picking "2x" would draw it at half its natural size.
  // A lazy image leads its `sizes` with `auto`: the browser then picks the
  // candidate for the width the image is really laid out at, which this
  // string cannot know. A two-column gallery drew a 352px-wide image in a
  // 176px column, so the declared 352px fetched the 704px candidate on
  // every phone (Lighthouse 2026-10-19, F10). `auto` applies to lazy
  // images only, and a browser without it reads the declared list after it.
  const lazy = attrs.loading ? attrs.loading.toLowerCase() === 'lazy' : config.addLazyLoading
  // `auto` also gives the image a 300px fallback intrinsic size (HTML
  // rendering: `contain-intrinsic-size`), which only a width the layout
  // already fixes overrides: an authored width, pixel or percentage. An
  // image with neither keeps its natural size and gets plain `sizes`.
  const layoutWidthKnown = !!(attrs.width || attrs.widthPercent)
  // Known size: the authored pixel width, or the real size the API recorded
  // (which also lets a `width="100%"` image, drawn at the column's width,
  // offer a retina candidate it can really fill). With no authored width the
  // image is drawn at its natural size, up to the column.
  const sizesWidth = layoutWidthKnown ? width : Math.min(width, attrs.naturalWidth ?? width)
  const srcset = attrs.width || attrs.naturalWidth
    ? ` srcset="${candidates.map(({ url, width: w }) => `${url} ${w}w`).join(', ')}" sizes="${lazy && layoutWidthKnown ? 'auto, ' : ''}(max-width: ${sizesWidth}px) 100vw, ${sizesWidth}px"`
    : ''
  newTag = newTag.replace(/src=["'][^"']*["']/i, `src="${candidates[0]?.url}"${srcset}`)

  // A pixel width/height is the author's and stays, and so does a
  // percentage width: "100%" from the editor's image dialog draws the image
  // across that share of the column, as the editor shows it (HTML maps a
  // percentage `width` to the CSS width; `.article img` sets no width of
  // its own). Without the recorded real size, no 2x candidate for it:
  // `sizes` cannot name the column, so a retina screen would fetch twice
  // the page frame. Any other width, and a
  // non-pixel height (`height: auto` keeps the aspect), is dropped.
  if (!attrs.width && !attrs.widthPercent) {
    newTag = newTag.replace(/\s+width=["'][^"']*["']/i, '')
  }
  if (!attrs.height) {
    newTag = newTag.replace(/\s+height=["'][^"']*["']/i, '')
  }

  // A browser reserves an image's space from numeric width and height
  // attributes. Percentages, as TinyMCE writes them, give it no ratio, so a
  // lazy image shifted the page as it arrived: the recorded real size
  // supplies one. Authored pixel attributes already do.
  // An aspect-ratio the author wrote in `style` (a square crop) stays theirs.
  const authoredRatio = /(?:^|[;\s"'])aspect-ratio\s*:/i.test(String(attrs.style ?? ''))
  if (attrs.naturalWidth && attrs.naturalHeight && !(attrs.width && attrs.height) && !authoredRatio) {
    const ratio = `aspect-ratio: ${attrs.naturalWidth} / ${attrs.naturalHeight}`
    newTag = attrs.style !== undefined
      ? newTag.replace(/(\sstyle=)(["'])(.*?)\2/i, (_, name, quote, value) => `${name}${quote}${value.trim().replace(/;?$/, ';')} ${ratio}${quote}`)
      : newTag.replace(/<img/i, `<img style="${ratio}"`)
  }

  // Add loading="lazy" if not present and enabled
  if (config.addLazyLoading && !attrs.loading) {
    newTag = newTag.replace(/<img/i, '<img loading="lazy"')
  }

  // Add decoding="async" if not present and enabled
  if (config.addAsyncDecoding && !attrs.decoding) {
    newTag = newTag.replace(/<img/i, '<img decoding="async"')
  }

  return newTag
}

/**
 * Transform all images in HTML content to use optimized URLs
 *
 * @param html - Raw HTML content (e.g., from CMS/TinyMCE)
 * @param config - Optimization configuration
 * @returns HTML with transformed image URLs
 *
 * @example
 * ```ts
 * const optimizedHtml = transformHtmlImages(blogPostBody, {
 *   mediaStreamPath: '/media_stream-image',
 *   allowedDomains: ['https://static.example.com'],
 * })
 * ```
 */
export function transformHtmlImages(
  html: string,
  config: Partial<HtmlImageOptimizationConfig> = {},
): string {
  if (!html) return ''

  const mergedConfig: Required<HtmlImageOptimizationConfig> = {
    ...defaultHtmlImageConfig,
    ...config,
  }

  // Match all img tags
  const imgRegex = /<img[^>]*>/gi

  return html.replace(imgRegex, (imgTag) => {
    return transformImgTag(imgTag, mergedConfig)
  })
}

/**
 * Strip all HTML tags from a string, returning plain text.
 * Loops until stable to prevent incomplete sanitization from nested tags
 * (e.g., `<scr<script>ipt>` → `<script>` after one pass).
 */
export function stripHtmlTags(html: string): string {
  if (!html) return ''

  const tagPattern = /<[^>]*>/g
  let result = html
  let prev = ''
  while (result !== prev) {
    prev = result
    result = result.replace(tagPattern, '')
  }
  return result
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: '\'',
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
}

const ENTITY_RE = /&(#\d{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,31});/g

/**
 * Decode the HTML character references an editor's rich text leaves
 * behind, in ONE pass over the string.
 *
 * A pass per entity would be wrong, not just slower: replacing `&lt;`
 * before `&amp;` turns the literal text `&amp;lt;` into `<`. One regex
 * with a lookup table decodes each reference exactly once, and an
 * unknown name is left untouched rather than dropped.
 */
export function decodeHtmlEntities(html: string): string {
  if (!html || !html.includes('&')) return html || ''

  return html.replace(ENTITY_RE, (match, ref: string) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X'
        ? Number.parseInt(ref.slice(2), 16)
        : Number.parseInt(ref.slice(1), 10)
      // Lone surrogates and out-of-range code points would throw.
      if (!Number.isFinite(code) || code <= 0 || code > 0x10FFFF) return match
      if (code >= 0xD800 && code <= 0xDFFF) return match
      return String.fromCodePoint(code)
    }
    return NAMED_ENTITIES[ref] ?? match
  })
}

/**
 * Text made safe to place inside a double-quoted HTML attribute: `&`
 * first, so an existing reference is not decoded later, then the quotes
 * and angle brackets. For HTML built as a string (the RSS feed's
 * descriptions), where a title with a `"` cut the `alt` short.
 */
export function escapeHtmlAttribute(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

/** An opening or closing tag of an element that breaks a line, and `<br>` / `<hr>`. */
const BLOCK_BOUNDARY = /<\/?(?:address|article|aside|blockquote|br|dd|details|div|dl|dt|figcaption|figure|footer|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)\b[^>]*>/gi

/**
 * Reduce HTML content to the text a human would read — tags removed,
 * character references decoded, whitespace collapsed.
 *
 * Tags are stripped BEFORE entities are decoded. The other order lets
 * an escaped `&lt;div&gt;` in the copy become a real tag that the
 * stripper then eats, silently deleting text the author wrote.
 *
 * A block element ends a line where the reader sees one, so its tags
 * leave a space: `<p>Γραφείο.</p><ul><li>Δύο θύρες</li></ul>` reads
 * "Γραφείο. Δύο θύρες", where a bare strip glued it into
 * "Γραφείο.Δύο θύρες". An inline tag (`<b>`, `<a>`, `<span>`) sits inside
 * a word as often as between two, so it leaves nothing.
 */
export function htmlToPlainText(html: string): string {
  if (!html) return ''

  return decodeHtmlEntities(stripHtmlTags(html.replace(BLOCK_BOUNDARY, ' '))).replace(/\s+/g, ' ').trim()
}

/**
 * The questions a rich text answers: the editor's accordion blocks
 * (`<details><summary>`) whose title is a question, in Latin or Greek
 * punctuation. An accordion titled anything else is only a collapsed
 * section, so it is left out.
 */
export function faqFromHtml(html: string | null | undefined): Array<{ question: string, answer: string }> {
  if (!html) return []

  const blocks = html.matchAll(/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi)
  return [...blocks]
    .map(([, summary = '', body = '']) => ({ question: htmlToPlainText(summary), answer: htmlToPlainText(body) }))
    .filter(({ question, answer }) => answer && /[?;\u037E]$/.test(question))
}

/**
 * Extract all image sources from HTML content
 * Useful for preloading or prefetching
 */
export function extractImageSources(html: string): string[] {
  if (!html) return []

  const sources: string[] = []
  const imgRegex = /<img[^>]*src=["']([^"']+)["'][^>]*>/gi
  let match

  while ((match = imgRegex.exec(html)) !== null) {
    if (match[1]) {
      sources.push(match[1])
    }
  }

  return sources
}
