/**
 * The picture on each row of the editor's library: a schematic
 * of what the block lays out, one per block type, drawn from three tones so
 * it follows the editor's palette in light and dark (`Builder/Schematic.vue`):
 * a `frame` (an area: an image, a card), a `text` bar, an `accent` (a button,
 * a highlight). Shapes sit on a `BUILDER_SCHEMATIC_VIEW` canvas. Every block
 * the library offers has one (`test/unit/app/builder/schematics.spec.ts`).
 */
export type BuilderSchematicTone = 'frame' | 'text' | 'accent'

export interface BuilderSchematicShape {
  tone: BuilderSchematicTone
  x: number
  y: number
  width: number
  height: number
  /** Round ends: a pill, a dot. */
  round?: boolean
}

/** The schematic canvas, in its own units. */
export const BUILDER_SCHEMATIC_VIEW = { width: 120, height: 80 } as const

/** The canvas of a whole page's schematic (`builderPageSchematic`), in the same units. */
export const BUILDER_PAGE_SCHEMATIC_VIEW = { width: 120, height: 160 } as const

const shape = (tone: BuilderSchematicTone, x: number, y: number, width: number, height: number, round = false): BuilderSchematicShape =>
  ({ tone, x, y, width, height, ...(round && { round }) })

const frame = (x: number, y: number, width: number, height: number) => shape('frame', x, y, width, height)
const text = (x: number, y: number, width: number, height = 4) => shape('text', x, y, width, height, true)
const accent = (x: number, y: number, width: number, height = 8) => shape('accent', x, y, width, height, true)

/** A heading and, under it, `lines` lines of text, left-aligned at `x`. */
const copy = (x: number, y: number, width: number, lines = 2) => [
  text(x, y, width * 0.7, 6),
  ...Array.from({ length: lines }, (_, line) => text(x, y + 11 + line * 7, width - line * 8)),
]

/** A row of `count` cards of the same size, each a frame with a line under it. */
const cards = (y: number, count: number, height = 30, withText = true) => {
  const gap = 6
  const width = (108 - gap * (count - 1)) / count
  return Array.from({ length: count }, (_, card) => [
    frame(6 + card * (width + gap), y, width, height),
    ...(withText ? [text(6 + card * (width + gap), y + height + 4, width * 0.8)] : []),
  ]).flat()
}

/** A heading row over a band: a title on the left, a link on the right. */
const bandHeading = (y = 8) => [text(6, y, 46, 6), text(90, y + 1, 24)]

const heroBanner = [frame(0, 0, 120, 80), ...copy(10, 22, 60), accent(10, 58, 30)]
const productRow = (count: number) => [...bandHeading(), ...cards(22, count, 32)]

export const BUILDER_SCHEMATICS: Readonly<Record<string, readonly BuilderSchematicShape[]>> = {
  // Heroes
  hero_banner: heroBanner,
  hero_carousel: [...heroBanner, shape('accent', 52, 72, 4, 4, true), shape('text', 60, 72, 4, 4, true), shape('text', 68, 72, 4, 4, true)],
  loyalty_hero: [frame(0, 0, 120, 80), ...copy(10, 16, 56), accent(10, 54, 30), frame(76, 16, 34, 44)],
  // Text, search and buttons on the left; the picture over a product card on the right.
  hero_showcase: [...copy(8, 14, 48), frame(8, 40, 48, 10), accent(8, 56, 22), shape('frame', 34, 56, 22, 8, true), frame(64, 10, 50, 26), frame(64, 42, 50, 28), accent(96, 60, 14, 6)],

  // Products
  featured_products: productRow(3),
  products_grid: [...bandHeading(), ...cards(22, 4, 20, false), ...cards(48, 4, 20, false)],
  products_slider: [...productRow(4), shape('accent', 108, 34, 8, 8, true)],
  product_categories: [...bandHeading(), ...cards(22, 3, 40)],
  recently_viewed: [...bandHeading(), ...cards(22, 5, 26)],
  offers_preview: [...bandHeading(), frame(6, 22, 51, 46), frame(63, 22, 51, 46), accent(12, 56, 22), accent(69, 56, 22)],
  search_bar: [frame(14, 30, 92, 20), text(22, 38, 50), accent(88, 34, 12, 12)],

  // Content
  rich_text: copy(10, 14, 100, 6),
  media_text: [frame(6, 10, 50, 60), ...copy(64, 18, 50, 3), accent(64, 56, 26)],
  about_content: [...copy(10, 10, 100, 3), frame(10, 46, 100, 28)],
  vision_content: [text(30, 14, 60, 6), ...Array.from({ length: 3 }, (_, line) => text(20 + line * 4, 28 + line * 8, 80 - line * 8)), accent(46, 60, 28)],
  what_is_microlearning: [...copy(10, 10, 60, 3), frame(76, 10, 36, 36), ...cards(52, 3, 18, false)],
  why_microlearning: [text(10, 8, 60, 6), ...cards(22, 3, 22), ...cards(56, 3, 10, false)],
  pull_quote: [shape('accent', 12, 18, 10, 10, true), text(28, 22, 80, 6), text(28, 34, 70, 6), text(28, 50, 34)],
  story_timeline: [text(6, 6, 46, 6), frame(58, 18, 4, 58), ...[20, 40, 60].flatMap(y => [shape('accent', 56, y, 8, 8, true), text(70, y + 2, 40), text(14, y + 2, 36)])],
  faq: [text(6, 6, 50, 6), ...[20, 34, 48, 62].flatMap(y => [frame(6, y, 108, 10), text(10, y + 3, 60), shape('text', 104, y + 3, 4, 4, true)])],
  features_grid: [text(30, 6, 60, 6), ...[0, 1, 2].flatMap(column => [shape('accent', 14 + column * 36, 24, 12, 12, true), text(10 + column * 36, 42, 26), text(10 + column * 36, 50, 22)])],
  image_gallery: [frame(6, 6, 52, 34), frame(62, 6, 52, 34), frame(6, 44, 34, 30), frame(44, 44, 34, 30), frame(82, 44, 32, 30)],

  // Trust
  testimonials: [text(6, 6, 50, 6), ...cards(20, 3, 44, false), ...[0, 1, 2].flatMap(card => [text(12 + card * 38, 28, 24), text(12 + card * 38, 36, 20), shape('accent', 12 + card * 38, 52, 8, 8, true)])],
  trust_badges: [frame(6, 30, 108, 20), ...[0, 1, 2, 3].flatMap(badge => [shape('accent', 12 + badge * 27, 36, 8, 8, true), text(23 + badge * 27, 38, 14)])],
  stats_strip: [...[0, 1, 2].flatMap(column => [text(10 + column * 36, 28, 24, 10), text(10 + column * 36, 44, 30)])],
  partner_strip: [text(30, 14, 60, 5), ...[0, 1, 2, 3, 4].map(logo => frame(6 + logo * 22.5, 34, 18, 14))],
  store_assurances: [...[0, 1, 2, 3].flatMap(promise => [shape('accent', 8 + promise * 27, 28, 10, 10, true), text(8 + promise * 27, 44, 22), text(8 + promise * 27, 52, 16)])],

  // Blog
  blog_posts_grid: [...bandHeading(), ...cards(22, 3, 30), text(6, 66, 30), text(44, 66, 30), text(82, 66, 30)],
  blog_posts_list: [text(6, 6, 50, 6), ...[18, 38, 58].flatMap(y => [frame(6, y, 30, 16), text(42, y + 2, 60), text(42, y + 10, 46)])],
  blog_posts_carousel: [...bandHeading(), ...cards(22, 3, 36), shape('accent', 108, 36, 8, 8, true)],
  blog_categories: [text(6, 8, 50, 6), ...[0, 1, 2, 3].map(chip => accent(6 + chip * 27, 26, 23)), ...[0, 1, 2].map(chip => shape('text', 6 + chip * 27, 40, 23, 8, true))],

  // Store
  product_reviews: [...copy(6, 12, 34, 1), accent(6, 34, 30), frame(50, 12, 64, 18), frame(50, 34, 64, 18), frame(50, 56, 64, 18)],
  product_suggestions: productRow(4),
  contact_panel: [...copy(6, 10, 50, 3), frame(64, 10, 50, 60), text(70, 18, 36), text(70, 30, 36), accent(70, 56, 30)],
  business_hours: [text(6, 8, 50, 6), ...[22, 32, 42, 52, 62].flatMap(y => [text(10, y, 30), text(80, y, 26)])],
  location_map: [frame(0, 0, 120, 80), shape('accent', 56, 30, 10, 10, true), frame(8, 52, 44, 20)],
  newsletter_signup: [text(30, 18, 60, 6), text(22, 30, 76), frame(20, 46, 56, 12), accent(80, 46, 20, 12)],
  cta_banner: [frame(6, 16, 108, 48), text(16, 30, 56, 6), text(16, 42, 44), accent(84, 34, 22, 12)],

  // Layout
  divider: [frame(10, 39, 100, 2)],
  free_section: [...copy(6, 8, 60, 2), accent(6, 34, 26), shape('text', 36, 34, 22, 8, true), ...cards(50, 3, 22, false)],
  spacer: [shape('text', 56, 14, 8, 8, true), frame(59, 26, 2, 28), shape('text', 56, 58, 8, 8, true)],

  // Navigation
  header_menu: [frame(0, 26, 120, 28), text(8, 37, 24, 6), text(44, 38, 14), text(62, 38, 14), text(80, 38, 14), shape('accent', 104, 36, 8, 8, true)],
  footer_menu: [frame(0, 10, 120, 70), ...[0, 1, 2].flatMap(column => [text(10 + column * 36, 20, 24, 5), text(10 + column * 36, 32, 20), text(10 + column * 36, 40, 22), text(10 + column * 36, 48, 18)])],
  mobile_menu: [frame(34, 4, 52, 72), ...[14, 26, 38, 50].map(y => text(42, y, 34)), accent(42, 62, 28)],

  // Elements
  alert: [frame(8, 22, 104, 36), shape('accent', 16, 34, 10, 10, true), text(34, 31, 56, 6), text(34, 43, 70)],
  avatar: [shape('frame', 40, 14, 40, 40, true), text(46, 62, 28)],
  badge: [shape('accent', 34, 34, 52, 12, true), text(44, 38, 32)],
  form: [text(14, 8, 34), frame(14, 15, 92, 11), text(14, 32, 26), frame(14, 39, 43, 11), frame(63, 39, 43, 11), accent(14, 60, 34, 10)],
  input: [text(14, 26, 40), frame(14, 36, 92, 14), text(20, 41, 34)],
  textarea: [text(14, 14, 40), frame(14, 24, 92, 40), text(20, 30, 70), text(20, 38, 56)],
  radio_group: [text(14, 12, 60), ...[26, 41, 56].flatMap((y, at) => [shape(at === 0 ? 'accent' : 'frame', 14, y, 8, 8, true), text(28, y + 2, 50 - at * 8)])],
  select: [text(14, 26, 40), frame(14, 36, 92, 14), text(20, 41, 40), shape('accent', 94, 40, 6, 6)],
  checkbox_group: [text(14, 12, 60), ...[26, 41, 56].flatMap((y, at) => [shape(at < 2 ? 'accent' : 'frame', 14, y, 8, 8), text(28, y + 2, 50 - at * 8)])],
  checkbox: [shape('accent', 14, 34, 11, 11), text(32, 37, 70), text(32, 45, 48, 3)],
  input_number: [text(14, 26, 40), frame(14, 36, 92, 14), text(54, 41, 12), accent(20, 40, 7, 6), accent(93, 40, 7, 6)],
  input_date: [text(14, 26, 40), frame(14, 36, 92, 14), text(20, 41, 44), shape('accent', 93, 39, 8, 8)],
  input_time: [text(14, 26, 40), frame(14, 36, 92, 14), text(20, 41, 24), shape('accent', 93, 39, 8, 8, true)],
  input_rating: [text(24, 24, 72), ...Array.from({ length: 5 }, (_, at) => shape(at < 4 ? 'accent' : 'frame', 24 + at * 15, 38, 11, 11, true))],
  ...Object.fromEntries(['radio_group_item', 'select_item', 'checkbox_group_item'].map(type => [type, [shape('accent', 24, 35, 10, 10, type === 'radio_group_item'), text(42, 38, 50)]])),
  button: [accent(30, 30, 60, 20)],
  blog_posts: [...cards(12, 3, 30), text(6, 50, 30), text(44, 50, 30), text(82, 50, 30), text(6, 60, 20), text(44, 60, 20), text(82, 60, 20)],
  language_select: [frame(30, 28, 60, 24), shape('accent', 38, 35, 10, 10, true), text(54, 38, 26)],
  page_contents: [text(24, 10, 44, 5), frame(24, 24, 2, 46), ...[26, 38, 50, 62].map((y, at) => shape(at ? 'text' : 'accent', 34, y, at % 2 ? 44 : 56, 4, true))],
  search: [frame(14, 30, 92, 20), text(22, 38, 50), accent(88, 34, 12, 12)],
  store_menu: [...[0, 1, 2, 3].map(at => shape(at ? 'text' : 'accent', 8 + at * 27, 38, 22, 5, true))],
  image: [frame(14, 8, 92, 64), shape('accent', 26, 52, 12, 12, true), text(46, 56, 40)],
  text: copy(14, 16, 92, 5),
  avatar_group: [0, 1, 2].map(person => shape(person === 2 ? 'accent' : 'frame', 24 + person * 24, 26, 28, 28, true)),
  card: [frame(20, 8, 80, 64), text(28, 16, 44, 6), text(28, 28, 60), accent(28, 54, 26)],
  chat_message: [shape('accent', 10, 14, 14, 14, true), frame(30, 14, 78, 34), text(38, 22, 56), text(38, 32, 40)],
  chat_shimmer: [text(22, 37, 30, 6), shape('accent', 54, 37, 16, 6, true), text(72, 37, 26, 6)],
  chip: [frame(40, 22, 40, 40), shape('accent', 72, 14, 16, 16, true)],
  container: [frame(8, 10, 104, 2), frame(8, 68, 104, 2), frame(8, 10, 2, 60), frame(110, 10, 2, 60), ...copy(20, 24, 70, 2), accent(20, 52, 26)],
  empty: [shape('accent', 51, 8, 18, 18, true), text(36, 34, 48, 6), text(28, 46, 64), shape('frame', 42, 58, 36, 10, true)],
  field_group: [frame(16, 30, 29, 20), accent(46, 30, 28, 20), frame(75, 30, 29, 20)],
  icon: [shape('accent', 44, 24, 32, 32, true)],
  kbd: [frame(42, 24, 36, 32), text(52, 37, 16, 6)],
  link: [text(26, 34, 58, 6), shape('accent', 26, 44, 58, 2), shape('accent', 90, 33, 8, 8, true)],
  page_columns: [frame(6, 8, 32, 38), frame(6, 50, 32, 22), frame(44, 8, 32, 22), frame(44, 34, 32, 38), frame(82, 8, 32, 30), frame(82, 42, 32, 30)],
  page_grid: [...cards(8, 3, 28, false), ...cards(44, 3, 28, false)],
  page_list: [12, 34, 56].flatMap(y => [shape('accent', 12, y, 12, 12, true), text(32, y + 4, 60), frame(12, y + 16, 96, 1)]),
  page_logos: [text(36, 14, 48, 6), ...[0, 1, 2, 3].map(logo => frame(10 + logo * 26, 38, 20, 18))],
  page_feature: [shape('accent', 14, 28, 16, 16, true), text(38, 28, 48, 6), text(38, 41, 64)],
  page_section: [text(8, 16, 24, 3), text(8, 24, 44, 6), text(8, 36, 40), text(8, 44, 44), accent(8, 56, 24), frame(62, 12, 50, 56)],
  pricing_plans: [0, 1, 2].flatMap(plan => [frame(6 + plan * 37, 8, 34, 64), text(11 + plan * 37, 15, 18), text(11 + plan * 37, 24, 22, 8), ...[38, 45].map(y => text(11 + plan * 37, y, 24)), plan === 1 ? accent(11 + plan * 37, 56, 24, 9) : text(11 + plan * 37, 56, 24, 9)]),
  user: [shape('accent', 14, 26, 28, 28, true), text(50, 30, 48, 6), text(50, 43, 34)],
  color_mode_avatar: [shape('frame', 18, 22, 36, 36, true), shape('accent', 66, 22, 36, 36, true)],
  color_mode_image: [frame(8, 14, 50, 52), shape('accent', 62, 14, 50, 52)],
  accordion: [frame(10, 8, 100, 30), text(16, 13, 56), text(16, 23, 80), text(16, 30, 60), ...[44, 58].flatMap(y => [frame(10, y, 100, 10), text(16, y + 3, 50), shape('text', 100, y + 3, 4, 4, true)])],
  carousel: [...cards(14, 3, 38, false), shape('text', 48, 62, 6, 6, true), shape('accent', 57, 62, 6, 6, true), shape('text', 66, 62, 6, 6, true)],
  chart: [frame(12, 68, 96, 2), ...[24, 38, 30, 48].map((height, at) => shape(at === 3 ? 'accent' : 'text', 18 + at * 23, 66 - height, 14, height))],
  marquee: [...[0, 1, 2, 3].map(at => shape(at === 1 ? 'accent' : 'frame', 2 + at * 30, 28, 26, 14, true)), shape('text', 52, 54, 16, 6, true)],
  progress: [text(12, 26, 40), text(94, 26, 14), shape('frame', 12, 40, 96, 8, true), shape('accent', 12, 40, 58, 8, true)],
  progress_group: [frame(12, 14, 96, 10), shape('accent', 12, 14, 50, 10), shape('text', 62, 14, 28, 10), ...[34, 48, 62].flatMap((y, at) => [shape(at ? 'text' : 'accent', 12, y, 6, 6, true), text(24, y + 1, 44), text(96, y + 1, 12)])],
  table: [text(10, 8, 44, 5), accent(10, 19, 100, 8), ...[34, 48, 62].flatMap(y => [text(10, y, 26), text(46, y, 24), text(82, y, 26), frame(10, y + 8, 100, 1)])],
  tree: [text(12, 10, 44, 5), frame(16, 20, 1, 34), ...[24, 36, 48].map(y => text(24, y, 48)), text(12, 62, 38, 5)],
  stepper: [frame(24, 23, 72, 2), ...[0, 1, 2].flatMap(step => [shape(step ? 'text' : 'accent', 16 + step * 36, 16, 16, 16, true), text(10 + step * 36, 40, 28), text(12 + step * 36, 49, 24)])],
  tabs: [frame(10, 10, 100, 14), accent(12, 12, 32, 10), text(54, 15, 20), text(84, 15, 20), ...copy(14, 34, 92, 4)],
  timeline: [frame(19, 14, 2, 56), ...[10, 32, 54].flatMap((y, at) => [shape(at ? 'text' : 'accent', 15, y, 10, 10, true), text(34, y, 44, 5), text(34, y + 9, 64)])],
  // Its button, and what opens at a press of it: over a page, from its side, beside the button, under it.
  modal: [frame(4, 6, 112, 68), shape('text', 24, 16, 72, 48), frame(28, 20, 64, 40), text(34, 26, 34, 5), text(34, 37, 50), accent(34, 47, 22)],
  slideover: [frame(4, 6, 112, 68), accent(12, 18, 26), shape('text', 66, 6, 50, 68), frame(68, 8, 46, 64), text(74, 16, 26, 5), text(74, 28, 34), text(74, 36, 28)],
  popover: [accent(44, 14, 32, 12), shape('frame', 57, 31, 6, 6, true), frame(26, 34, 68, 32), text(34, 42, 40), text(34, 52, 50)],
  dropdown_menu: [accent(38, 8, 44, 12), frame(30, 25, 60, 46), ...[32, 44, 56].flatMap(y => [shape('text', 36, y, 6, 6, true), text(48, y + 1, 32)])],
  collapsible: [accent(12, 12, 40, 12), shape('text', 56, 16, 6, 4, true), ...[34, 44, 54].map((y, at) => text(12, y, at === 2 ? 56 : 92))],
  separator: [frame(8, 39, 40, 2), shape('text', 54, 36, 12, 8, true), frame(72, 39, 40, 2)],

  // Blocks inside a section
  bullet: [shape('accent', 20, 36, 8, 8, true), text(34, 38, 66)],
  chart_point: [frame(20, 60, 80, 2), shape('accent', 52, 26, 16, 34), text(44, 68, 32)],
  chart_series: [frame(12, 68, 96, 2), shape('accent', 18, 46, 14, 20), shape('accent', 41, 34, 14, 32), shape('accent', 64, 40, 14, 26), shape('accent', 87, 22, 14, 44)],
  faq_item: [frame(10, 24, 100, 14), text(16, 29, 60), shape('text', 98, 29, 6, 4, true), text(16, 46, 80), text(16, 54, 64)],
  feature_item: [shape('accent', 50, 14, 20, 20, true), text(36, 42, 48, 6), text(30, 54, 60)],
  footer_column: [text(30, 14, 40, 6), text(30, 28, 50), text(30, 38, 44), text(30, 48, 52)],
  nav_link: [text(30, 34, 46, 6), shape('text', 82, 34, 8, 6, true)],
  accordion_item: [frame(10, 14, 100, 50), text(16, 22, 60), shape('text', 98, 22, 6, 4, true), text(16, 38, 84), text(16, 48, 66)],
  dropdown_menu_item: [frame(18, 26, 84, 26), shape('text', 26, 35, 8, 8, true), text(42, 37, 46)],
  page_logo: [frame(34, 24, 52, 32)],
  partner: [frame(30, 22, 60, 36)],
  pricing_plan: [frame(30, 6, 60, 68), text(38, 13, 30), text(38, 23, 40, 10), ...[40, 48].flatMap(y => [shape('accent', 38, y, 4, 4, true), text(46, y, 34)]), accent(38, 58, 44, 10)],
  progress_group_item: [shape('accent', 14, 36, 8, 8, true), text(28, 38, 46), text(92, 38, 14)],
  spec_card: [frame(20, 8, 80, 64), text(28, 16, 40, 6), ...[30, 42, 54].flatMap(y => [text(28, y, 24), text(64, y, 28)])],
  spec_row: [text(14, 36, 40), text(70, 36, 36)],
  stepper_item: [shape('accent', 50, 14, 20, 20, true), text(36, 42, 48, 6), text(30, 54, 60)],
  stat: [text(38, 26, 44, 12), text(30, 46, 60)],
  table_column: [accent(40, 8, 40, 10), ...[28, 42, 56].map(y => text(44, y, 32))],
  table_row: [frame(10, 28, 100, 1), text(12, 37, 26), text(47, 37, 26), text(82, 37, 26), frame(10, 50, 100, 1)],
  tabs_item: [accent(12, 10, 40, 12), frame(10, 24, 100, 46), ...copy(18, 32, 80, 2)],
  testimonial: [frame(14, 10, 92, 60), text(22, 20, 72), text(22, 30, 64), shape('accent', 22, 52, 10, 10, true), text(38, 54, 36)],
  timeline_item: [frame(22, 8, 2, 64), shape('accent', 18, 26, 10, 10, true), text(36, 24, 30), text(36, 34, 56, 6), text(36, 46, 64)],
  timeline_entry: [shape('accent', 18, 34, 10, 10, true), text(36, 32, 56, 6), text(36, 44, 46)],
  tree_item: [text(20, 36, 56, 6), shape('text', 92, 37, 6, 4, true)],
  trust_badge: [shape('accent', 34, 34, 12, 12, true), text(52, 38, 34)],
}

/** The space between two sections of a page's schematic. */
const PAGE_GAP = 6

/** The schematic of a page: those of its sections (`types`), one under the other, flattened to fill the page between them. */
export function builderPageSchematic(types: readonly string[]): BuilderSchematicShape[] {
  const band = (BUILDER_PAGE_SCHEMATIC_VIEW.height + PAGE_GAP) / types.length
  const scale = (band - PAGE_GAP) / BUILDER_SCHEMATIC_VIEW.height
  return types.flatMap((type, index) => (BUILDER_SCHEMATICS[type] ?? []).map(shape => ({ ...shape, y: index * band + shape.y * scale, height: shape.height * scale })))
}
