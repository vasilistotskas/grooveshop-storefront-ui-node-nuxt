/**
 * Rebase absolute URLs in `useLocaleHead()` output onto the tenant's
 * own origin.
 *
 * @nuxtjs/i18n builds canonical/hreflang/og:url from its `baseUrl`,
 * which is inherently PLATFORM-static: a function option does not
 * survive the module's runtimeConfig JSON serialization (verified in
 * 10.6 — and deprecated for v11), and an empty value degrades the tags
 * to relative links plus a per-request warning. Left as-is, every
 * non-platform tenant's pages carried the PLATFORM host in canonical,
 * hreflang, and og:url (observed live on staging tenant #2 — a
 * duplicate-content/cross-brand SEO leak).
 *
 * Only URLs that start with the configured platform origin are
 * rewritten; everything else (relative hrefs, third-party URLs) passes
 * through untouched.
 */

import { languageOfLocaleTag } from '~~/shared/i18n/localeTag'

interface LocaleHeadLink {
  [key: string]: unknown
  href?: string
  rel?: string
  hreflang?: string
}
interface LocaleHeadMeta {
  [key: string]: unknown
  content?: string
  property?: string
}

function swapOrigin(
  value: string | undefined,
  fromOrigin: string,
  toOrigin: string,
): string | undefined {
  if (!value || !value.startsWith(fromOrigin)) return value
  const rest = value.slice(fromOrigin.length)
  // Guard against prefix-only matches (https://a.com vs https://a.company)
  if (rest && rest[0] !== '/' && rest[0] !== '?' && rest[0] !== '#') {
    return value
  }
  return `${toOrigin}${rest}`
}

export function rebaseLocaleHeadOrigins<T extends object>(
  head: T,
  fromOrigin: string,
  toOrigin: string,
): T {
  const from = fromOrigin.replace(/\/+$/, '')
  const to = toOrigin.replace(/\/+$/, '')
  if (!from || !to || from === to) return head
  const { link, meta } = head as {
    link?: LocaleHeadLink[]
    meta?: LocaleHeadMeta[]
  }
  return {
    ...head,
    link: link?.map(l => ({ ...l, href: swapOrigin(l.href, from, to) })),
    meta: meta?.map(m => ({
      ...m,
      content:
        typeof m.content === 'string'
          ? swapOrigin(m.content, from, to)
          : m.content,
    })),
  }
}

/**
 * Drop the locale alternates a tenant does not serve.
 *
 * `useLocaleHead` builds the `hreflang` links and `og:locale:alternate`
 * from the BUILD-time locale list, which is platform-wide, whereas
 * locale availability is PER TENANT (`Tenant.available_locales`):
 * `app/middleware/locale-available.global.ts` answers 404 for a prefix
 * the tenant does not list. Left as-is, every Greek-only store
 * advertised `/en/**` to crawlers (Ahrefs 2026-09-11: 119 "404 page"
 * and 109 "hreflang to broken page", every one of them `/en/`).
 *
 * Same decisions as the sitemap gate in
 * server/plugins/sitemap-tenant-gate.ts: an alternate for an unserved
 * locale is dropped, and a single-language tenant emits NO alternates
 * at all — `hreflang` on a lone self-referential URL is noise.
 * Canonical, og:url and og:locale pass through untouched. Filtered on
 * what the tag CLAIMS (`hreflang` / `content`), never on the href's
 * path prefix.
 *
 * An empty list means the tenant has not resolved; fail open, as the
 * middleware does, rather than strip a bilingual store's alternates.
 */
export function gateLocaleHeadByTenant<T extends object>(
  head: T,
  allowedLocales: readonly string[],
): T {
  if (allowedLocales.length === 0) return head
  const multilingual = allowedLocales.length > 1
  const serves = (tag: string | undefined) =>
    multilingual && allowedLocales.includes(languageOfLocaleTag(tag))
  // The module emits each locale twice — by its `language` (`en-US`) and
  // by the bare language (`en`). A region claims a market: `en-US` says
  // "for the United States", which an English page of a Greek store is
  // not, and `el-GR` would exclude its Cypriot customers. The bare form
  // already covers the locale, so the regional duplicate only adds a
  // second URL for Ahrefs to audit and a targeting claim nobody made.
  const isRegional = (tag: string | undefined) =>
    !!tag && tag !== 'x-default' && /[-_]/.test(tag)
  const { link, meta } = head as {
    link?: LocaleHeadLink[]
    meta?: LocaleHeadMeta[]
  }
  return {
    ...head,
    link: link?.filter(
      l =>
        !(l.rel === 'alternate' && l.hreflang)
        || (serves(l.hreflang) && !isRegional(l.hreflang)),
    ),
    meta: meta?.filter(
      m => m.property !== 'og:locale:alternate' || serves(m.content),
    ),
  }
}

/**
 * The locale a document's canonical names: the current one when the
 * document exists in it (or nothing says otherwise), else the tenant's
 * default, else the first locale it does exist in — the order the page
 * itself falls back in.
 */
export function documentCanonicalLocale(
  declared: readonly string[] | undefined,
  current: string,
  defaultLocale: string,
): string {
  if (!declared?.length || declared.includes(current)) return current
  return declared.includes(defaultLocale) ? defaultLocale : declared[0]!
}

/**
 * Make the canonical and the hreflang alternates name the document's own
 * URLs: the canonical the one of `canonicalLocale`, each alternate the
 * one of the locale it claims, all through `hrefFor`. `og:url` names the
 * canonical's own URL.
 *
 * Used when a page declares what it renders (`useDocumentLocales`). The
 * head the i18n module builds is derived from the ROUTE, which is wrong
 * for a document in two ways — a decorative `[slug]` segment lets
 * `/post/1/anything` name itself, and a locale the document is not
 * written in would still be offered as a canonical. Either way the
 * hreflang set stops being self-canonical, which Ahrefs reports as
 * "hreflang to non-canonical".
 */
export function pointHeadAtDocument<T extends object>(
  head: T,
  hrefFor: (locale: string) => string,
  canonicalLocale: string,
): T {
  const { link, meta } = head as {
    link?: LocaleHeadLink[]
    meta?: LocaleHeadMeta[]
  }
  return {
    ...head,
    link: link?.map((l) => {
      if (l.rel === 'canonical') return { ...l, href: hrefFor(canonicalLocale) }
      if (l.rel === 'alternate' && l.hreflang) {
        return { ...l, href: hrefFor(languageOfLocaleTag(l.hreflang)) }
      }
      return l
    }),
    meta: meta?.map(m =>
      m.property === 'og:url' ? { ...m, content: hrefFor(canonicalLocale) } : m,
    ),
  }
}

/**
 * Make the canonical, the hreflang alternates and `og:url` of a page that
 * does not declare a document name `page` (`withPageQuery`): page 1 strips
 * any query, and pages 2+ keep `?page=N`. Callers pass
 * `useCanonicalListPage()`, which is > 1 only for an unfiltered paginated
 * list (the products index, the blog index, the blog categories list);
 * every non-list page and every filtered/sorted view passes 1 and strips
 * the query. A page that declares its document gets the same rule from
 * `useDocumentLocales().urlFor`.
 */
export function pointHeadAtPage<T extends object>(head: T, page: number): T {
  const { link, meta } = head as {
    link?: LocaleHeadLink[]
    meta?: LocaleHeadMeta[]
  }
  return {
    ...head,
    link: link?.map(l =>
      l.href && (l.rel === 'canonical' || (l.rel === 'alternate' && l.hreflang))
        ? { ...l, href: withPageQuery(l.href, page) }
        : l,
    ),
    meta: meta?.map(m =>
      m.property === 'og:url' && typeof m.content === 'string'
        ? { ...m, content: withPageQuery(m.content, page) }
        : m,
    ),
  }
}

/** A resolved head tag, as far as `isAddressTag` reads it. */
interface ResolvedHeadTag {
  tag: string
  props: Record<string, unknown>
}

/**
 * Whether a head tag names the page's own address: the canonical link, the
 * hreflang alternates and `og:url`, whoever produced them (the i18n head, the
 * SEO module's defaults, a page).
 */
export function isAddressTag({ tag, props }: ResolvedHeadTag): boolean {
  if (tag === 'link') return props.rel === 'canonical' || props.rel === 'alternate'
  return tag === 'meta' && props.property === 'og:url'
}

/**
 * Takes every tag that names the page's address out of the head once it is
 * resolved. For a page whose address is a secret (a share-preview link: the
 * path carries its token): the page is noindex, but a tag naming the address
 * would still publish the token wherever the head is read, a crawler or a
 * link unfurler included.
 */
export function hideAddressTags(head: ReturnType<typeof injectHead>): void {
  head.use({
    key: 'hide-address-tags',
    hooks: {
      'tags:resolve': (ctx) => {
        ctx.tags = ctx.tags.filter((tag: ResolvedHeadTag) => !isAddressTag(tag))
      },
    },
  })
}

/** The key of the one JSON-LD script the schema.org module renders. */
const SCHEMA_ORG_GRAPH_KEY = 'schema-org-graph'

/** `json` without the `priceValidUntil` of any object in it. */
export function withoutPriceValidUntil(json: string): string {
  return JSON.stringify(JSON.parse(json), (key, value) => key === 'priceValidUntil' ? undefined : value)
}

/**
 * Takes `priceValidUntil` out of the structured data once it is rendered.
 * The schema.org module gives every `Offer` without one the end of next
 * year, which tells Google the price holds until then; no store agreed to
 * that, and `productSchemaOrg` states no end date (storefront#682). The
 * module has no option for it: its resolver fills the empty field, so this
 * runs after it, on the head's `tags:afterResolve`.
 */
export function dropInventedPriceEndDate(head: ReturnType<typeof injectHead>): void {
  head.use({
    key: 'drop-invented-price-end-date',
    hooks: {
      'tags:afterResolve': ({ tags }) => {
        for (const tag of tags) {
          if (tag.key !== SCHEMA_ORG_GRAPH_KEY || typeof tag.innerHTML !== 'string') continue
          if (tag.innerHTML.includes('"priceValidUntil"')) tag.innerHTML = withoutPriceValidUntil(tag.innerHTML)
        }
      },
    },
  })
}

/**
 * The length band a meta description has to land in to be useful.
 *
 * Below ~110 characters every site-audit tool — Ahrefs, Sitebulb,
 * MetricSpot — reports "meta description too short", and the snippet
 * wastes the space Google gives it. Above ~160 the tail is truncated
 * away, so 155 leaves room for the ellipsis inside the budget.
 */
export const META_DESCRIPTION_MIN_LENGTH = 110
export const META_DESCRIPTION_MAX_LENGTH = 155

const SENTENCE_END_RE = /[.!?;:·…]$/

function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text

  // -1 leaves room for the ellipsis, so the result never exceeds `max`.
  const cut = text.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  // A single word longer than the budget has no boundary to fall back
  // on; a hard cut beats returning nothing.
  const body = lastSpace > 0 ? cut.slice(0, lastSpace) : cut
  return `${body.replace(/[\s,;:·—–-]+$/, '')}…`
}

/**
 * Build a meta description from the page's own copy, in priority order.
 *
 * The lead fragment is used alone when it already fills the band; a
 * short one is EXTENDED with what follows rather than replaced, so
 * hand-written copy is never thrown away. Fragments are joined as
 * sentences — a lead that does not end in punctuation gets a full stop,
 * which is what keeps the result reading as prose instead of two
 * clauses run together.
 *
 * Returns `undefined`, never '', when there is nothing to say: an empty
 * `content` attribute is worse than no tag, because it stops Google
 * falling back to a generated snippet.
 */
export function composeMetaDescription(
  parts: readonly (string | null | undefined)[],
  options: { min?: number, max?: number } = {},
): string | undefined {
  const min = options.min ?? META_DESCRIPTION_MIN_LENGTH
  const max = options.max ?? META_DESCRIPTION_MAX_LENGTH

  const fragments = parts
    .map(part => part?.replace(/\s+/g, ' ').trim() ?? '')
    .filter(Boolean)

  const lead = fragments[0]
  if (!lead) return undefined
  if (lead.length >= min) return truncateAtWord(lead, max)

  return truncateAtWord(joinSentences(fragments), max)
}

/** Fragments as one text, each a sentence: one that does not end in punctuation gets a full stop. */
function joinSentences(fragments: readonly string[]): string {
  return fragments.reduce((acc, fragment) =>
    SENTENCE_END_RE.test(acc) ? `${acc} ${fragment}` : `${acc}. ${fragment}`,
  )
}

/**
 * What a video of an article is described with: its own text on YouTube, and
 * for one without, its title with what the article is about. Google reports a
 * video that has none, and asks for a text unique to each video of the site
 * (Search Central, "Video structured data"), which the title makes it where an
 * article holds two.
 */
export function videoDescription(
  video: { name: string, description: string },
  articleDescription: string | undefined,
): string {
  const own = video.description.trim()
  return own || joinSentences([video.name.trim(), articleDescription ?? ''].filter(Boolean))
}
