/**
 * Client-safe page-builder helpers.
 *
 * The per-section props contracts are the blocks' own Zod schemas
 * (``app/blocks``): a page's sections are validated and stripped by the
 * builder page route (``server/api/builder/pages/[pageKey].get.ts``, the
 * single producer of section data), so nothing here may import zod:
 * this file sits in the client's eager graph via the section Renderer,
 * and a zod import here shipped 67KB of minified zod to every visitor
 * (2026-08-29 eager-graph audit).
 */
import { isPrivateUrl } from './utils/privateUrls'
import type { PRIVATE_PAGE_SECTIONS } from './utils/staticLayoutRoutes'

/**
 * Section types that render the page's ``<h1>``.
 *
 * A page must expose exactly one h1. Most sections are repeatable
 * content blocks and top out at ``<h2>``, but a hero legitimately IS the
 * main heading of the page it leads. So a page that also carries its own
 * ``<PageTitle>`` has to stand down when the tenant's layout already
 * supplies one — otherwise the two compete, which is the duplicate-h1
 * defect the navbar logo used to cause site-wide.
 *
 * Together with `HEADING_FROM_PROPS` and `heroCarouselHeading` it is the one
 * place that records which components own the document heading.
 */
export const HEADING_SECTION_TYPES: ReadonlySet<string> = new Set([
  'hero_banner',
  // Its `heading` and `headingAccent` are the two lines of one h1.
  'hero_showcase',
])

/**
 * The heading sections that draw their h1 only when they have a heading
 * (`v-if` on the h1 in every design): an artwork-only hero, or one a merchant
 * just inserted, renders none, so it does not stand the page's own h1 down.
 */
const HEADING_FROM_PROPS: ReadonlySet<string> = new Set(['hero_banner', 'hero_showcase'])

interface SectionLike {
  componentType: string
  props?: unknown
}

const trimmedText = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : ''

/**
 * The heading of a hero carousel's FIRST slide — the page's h1 when it
 * has one.
 *
 * A carousel is not in `HEADING_SECTION_TYPES` because its type alone
 * does not decide: an editorial carousel renders its first slide's
 * heading as the h1 (the later slides' as h2s), while an artwork-only
 * one, whose slides have no copy, renders no heading at all, and the page
 * has to keep its own.
 */
export function heroCarouselHeading(props: unknown): string {
  const slides = (props as { slides?: unknown } | undefined)?.slides
  if (!Array.isArray(slides)) return ''
  return trimmedText((slides[0] as { heading?: unknown } | undefined)?.heading)
}

/** The heading a section draws from its props: `heading`, then `headingAccent`, its second line (one h1). */
function propsHeading(props: unknown): string {
  const { heading, headingAccent } = (props ?? {}) as { heading?: unknown, headingAccent?: unknown }
  return [trimmedText(heading), trimmedText(headingAccent)].filter(Boolean).join(' ')
}

const ownsHeading = (section: SectionLike, index: number): boolean => {
  if (section.componentType === 'hero_carousel') return heroCarouselHeading(section.props) !== ''
  if (!HEADING_SECTION_TYPES.has(section.componentType)) return false
  // A hero laid out as a card is a band in the middle of a page unless it leads it: its heading is an h2 there (`PageSection/HeroBannerLayout`).
  if (index > 0 && section.componentType === 'hero_banner' && (section.props as { layout?: unknown } | undefined)?.layout === 'card') return false
  return !HEADING_FROM_PROPS.has(section.componentType) || propsHeading(section.props) !== ''
}

/** The section that has the page's h1: the first that draws a heading for one. */
export function headingSection<T extends SectionLike>(sections: readonly T[]): T | undefined {
  return sections.find(ownsHeading)
}

/** Whether a rendered section list already provides the page's h1. */
export function sectionsProvideHeading(
  sections: readonly SectionLike[] | undefined,
): boolean {
  return headingSection(sections ?? []) !== undefined
}

/**
 * How the section at `position`, a page's working part, heads itself: with the
 * page's h1 when no section has it, not at all under one that has (a hero
 * there is the page's title), and with an h2 above one: a hero further down
 * is no title for what stands before it.
 */
export function anchorHeading(
  sections: readonly SectionLike[],
  position: number,
): 'h1' | 'h2' | undefined {
  const owner = sections.findIndex(ownsHeading)
  if (owner === -1) return 'h1'
  return owner > position ? 'h2' : undefined
}

/**
 * The text of the heading a section list owns, for the page's `<title>`.
 *
 * A layout's admin label was NOT translatable, so a page's title tag
 * was one language for both locales — "Μητρώο έργων" on `/en/empeiria`, and "Eidikefsi"
 * (the slug, title-cased) on the pages whose layout predates its own
 * naming. The heading of the section that owns the `<h1>` is the same
 * text a reader sees at the top of the page, and it IS localised (a
 * section's props carry a per-locale override), so it is the better
 * title and needs no new model field.
 */
export function sectionsHeadingText(
  sections: readonly SectionLike[] | undefined,
): string | undefined {
  const owner = headingSection(sections ?? [])
  if (!owner) return undefined
  if (owner.componentType === 'hero_carousel') return heroCarouselHeading(owner.props) || undefined
  // A heading drawn on two lines (`hero_showcase`'s accent line) is one h1, so one title.
  return propsHeading(owner.props) || undefined
}

/**
 * What a page of sections calls itself: the heading of the section that owns
 * the h1, else the first heading any of them draws, so a page of bands alone
 * (a newsletter form, a text) has a title and an h1 too.
 */
export function sectionsTitle(
  sections: readonly SectionLike[] | undefined,
): string | undefined {
  const headingOf = ({ props }: SectionLike) => propsHeading(props) || trimmedText((props as { title?: unknown } | undefined)?.title)
  return sectionsHeadingText(sections) ?? ((sections ?? []).map(headingOf).find(Boolean) || undefined)
}

/** The settings a section keeps its running text in: `content` is rich text, the others are plain. */
const TEXT_SETTINGS = ['subheading', 'description', 'body', 'content'] as const

/**
 * The running text of a page's sections in the order they are read, for the
 * description of a page whose store wrote none; `plain` turns rich text into
 * words. A section's headings, labels and children are left out: they are no
 * sentences.
 */
export function sectionsText(
  sections: readonly SectionLike[],
  plain: (html: string) => string,
): string[] {
  return sections
    .flatMap(({ props }) => TEXT_SETTINGS.map((key) => {
      const text = trimmedText((props as Record<string, unknown> | undefined)?.[key])
      return key === 'content' ? plain(text) : text
    }))
    .filter(Boolean)
}

/**
 * Whether a rendered section list already carries the opening hours (the
 * `business_hours` band), so the contact page does not print them a second
 * time in its card.
 */
export function sectionsProvideHours(
  sections: readonly { componentType: string }[] | undefined,
): boolean {
  return (sections ?? []).some(section => section.componentType === 'business_hours')
}

/**
 * Whether a section of elements holds the page's trail and nothing else: it is
 * the trail in the place the store gave it, not a band of its own, and takes the
 * room a trail has at the top of a page (`PageSection/FreeSection.vue`).
 */
export function isTrailAlone(props: unknown): boolean {
  const { elements, eyebrow, heading, subheading, surface } = (props ?? {}) as { elements?: readonly { type: string }[], [text: string]: unknown }
  return elements?.length === 1 && elements[0]!.type === 'page_trail' && !eyebrow && !heading && !subheading && !surface
}

/**
 * Whether a section draws its own full-width band in a look that lays it edge
 * to edge, its own container inside: the magazine look (`look: 'magazine'`)
 * of any section, the bold look (`look: 'bold'`) of the
 * hero, the product grid, the posts, the tiles and the newsletter, the
 * promises as a card (`layout: 'card'`) and the posts as a feature card
 * (`layout: 'feature'`). A design whose shell holds its sections in a
 * container with a gap between them (webside's) lays these out of it, edge
 * to edge and with no gap, so a band is not framed twice; every other section,
 * and these in the look they always had, stays framed as before. The parts of
 * the product page carry the page's own measure (webside's `Product/Band`),
 * the lists of products and of posts, the author, the offers, the gift cards,
 * the loyalty programme, a text, a message and the 404 their container, as the
 * trail alone does (`isTrailAlone`), and the search page opens with a band of
 * its own, the field in it.
 */
export function sectionDrawsBand(section: SectionLike): boolean {
  const props = (section.props ?? {}) as { look?: unknown, layout?: unknown }
  if (props.look === 'magazine') return true
  switch (section.componentType) {
    case 'free_section':
      return isTrailAlone(props)
    case 'hero_banner':
      return props.layout !== undefined
    case 'hero_showcase':
    case 'products_grid':
    case 'newsletter_signup':
      return props.look === 'bold'
    case 'blog_posts_grid':
      return props.look === 'bold' || props.layout === 'feature'
    case 'blog_categories':
      return props.look === 'bold' && props.layout === 'tiles'
    case 'store_assurances':
      return props.layout === 'card'
    case 'product_listing':
    case 'blog_listing':
    case 'blog_category_list':
    case 'blog_author':
    case 'offers_listing':
    case 'gift_card_purchase':
    case 'loyalty_programme':
    case 'content_text':
    case 'message_result':
    case 'not_found':
    case 'search_results':
    case 'cart_main':
    case 'account_overview':
    case 'account_page':
    case 'auth_form':
    case 'checkout_main':
    case 'order_confirmation':
    case 'product_main':
    case 'product_reviews':
    case 'product_suggestions':
      return true
    default:
      return false
  }
}

/** Those that ask the store for something as they are drawn: its shipping rates, its ways to pay. */
const ASKING_SECTIONS: ReadonlySet<string> = new Set<(typeof PRIVATE_PAGE_SECTIONS)[number]>(['store_assurances'])

/**
 * The store's sections of a private page as the browser draws them under
 * `address`: one that holds a key (`isPrivateUrl`) takes none that asks for
 * something, so nothing is asked on behalf of whoever opened it.
 */
export const sectionsUnder = <Section extends Pick<BuilderSection, 'componentType'>>(address: string, sections: readonly Section[]): readonly Section[] =>
  isPrivateUrl(address) ? sections.filter(({ componentType }) => !ASKING_SECTIONS.has(componentType)) : sections

/**
 * The sections with every video in their texts left a link: for a page whose
 * address holds a key, or that is somebody's own, where no other site is asked
 * for anything.
 */
export function videosAsLinks(sections: readonly BuilderSection[]): BuilderSection[] {
  return sections.map(section => ({ ...section, embeddedVideos: [] }))
}

/**
 * A section list cut into runs of neighbours that draw their own band and
 * runs that do not, in order, each keyed by its first section's id: what a
 * shell that frames only the second kind lays out.
 */
export function sectionRuns<T extends SectionLike & { id: string }>(
  sections: readonly T[],
): Array<{ key: string, bands: boolean, sections: T[] }> {
  const runs: Array<{ key: string, bands: boolean, sections: T[] }> = []
  for (const section of sections) {
    const bands = sectionDrawsBand(section)
    const last = runs.at(-1)
    if (last && last.bands === bands) last.sections.push(section)
    else runs.push({ key: section.id, bands, sections: [section] })
  }
  return runs
}
