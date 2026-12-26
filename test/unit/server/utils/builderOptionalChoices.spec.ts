import { describe, expect, it } from 'vitest'
import { buildBlockCatalogue } from '~~/server/utils/builderCatalogue'
import { nuxtUiBlocks } from '~~/shared/builder/nuxt-ui/blocks'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * An optional choice never holds its own default.
 *
 * The editor draws every optional choice with a first entry of its own,
 * "Default", which stores no key and leaves the look to the section's
 * component. A choice that also held the value its component draws when the
 * key is left out offered two entries for one look, and a merchant could not
 * tell them apart (storefront issue 469). So each block's choices name only
 * looks the default is not, and a value left out of a choice is taken out of
 * the stored documents by an upgrade of the block (`upgradeLeavingOutDefaults`).
 *
 * What a component draws with the key left out cannot be read off the
 * catalogue, so `LEFT_OUT` states it, per block and setting pointer, for
 * every optional choice the catalogue serves Django: the value that draws
 * it (or the values, where several draw the same look), or `null` where no
 * value names that look (a colour scheme left out
 * follows the page; an icon left out draws none). A choice added to a block
 * fails here until it says what its Default draws.
 *
 * Reads the REAL blocks of `app/blocks` (`test/helpers/realBlocks.ts`).
 */
const definitions = realBlocks

/**
 * A Nuxt UI element draws a choice left out as the look its section gives it
 * says, or as the design's Nuxt UI theme does, which sets defaults of its own:
 * no value names either in every design.
 */
const NUXT_UI_TYPES = new Set(nuxtUiBlocks.map(({ type }) => type))

const LEFT_OUT: Record<string, Record<string, string | readonly string[] | null>> = {
  blog_categories: { '/layout': 'slider', '/look': null },
  blog_posts_carousel: { '/surface': 'default', '/colorScheme': null },
  blog_posts_grid: { '/surface': 'default', '/colorScheme': null, '/phoneLayout': 'row', '/layout': null, '/icon': null, '/look': null },
  blog_posts_list: { '/surface': 'default', '/colorScheme': null, '/look': null },
  business_hours: { '/surface': 'default' },
  contact_panel: { '/surface': 'primary' },
  // The check mark in the usual look, none in the magazine one.
  bullet: { '/icon': null },
  cta_banner: { '/surface': 'default', '/look': null },
  divider: { '/variant': 'line' },
  faq: { '/surface': 'default' },
  feature_item: { '/icon': null },
  featured_products: { '/surface': 'default', '/colorScheme': null, '/products/stock': 'any' },
  // Left out, a cell shows its icon, and a phone stacks the cells.
  features_grid: { '/surface': 'default', '/decor': 'none', '/marker': null, '/phoneLayout': null, '/layout': 'grid', '/look': null },
  // The page's own ground, which `default` is not: it adds the raised band's hairlines.
  free_section: { '/align': 'start', '/width': 'full', '/surface': 'default' },
  hero_banner: { '/decor': 'none', '/align': 'center', '/theme': 'auto', '/layout': null },
  hero_carousel: { '/aspect': 'wide' },
  hero_showcase: { '/colorScheme': null, '/look': null },
  image_gallery: { '/surface': 'default', '/look': null },
  location_map: { '/surface': 'default' },
  // No ground of its own, where `default` adds the raised band's hairlines.
  loyalty_hero: { '/surface': null },
  media_text: { '/surface': 'default', '/imagePosition': 'left', '/imageFit': 'cropped', '/decor': 'none', '/look': null },
  nav_link: { '/icon': null },
  partner_strip: { '/surface': 'ink' },
  pull_quote: { '/surface': 'ink' },
  newsletter_signup: { '/surface': 'muted', '/headingColor': null, '/look': null },
  offers_preview: { '/surface': 'ink' },
  product_categories: { '/surface': 'default', '/layout': ['tiles', 'grid'] },
  products_grid: { '/surface': 'default', '/colorScheme': null, '/products/stock': 'any', '/look': null },
  products_slider: { '/surface': 'default', '/colorScheme': null, '/products/stock': 'any' },
  spacer: { '/height': 'md' },
  stats_strip: { '/surface': 'muted' },
  store_assurances: { '/surface': 'default', '/layout': null },
  story_timeline: { '/surface': 'default', '/look': null },
  testimonials: { '/surface': 'default' },
  timeline_entry: { '/icon': null },
  trust_badge: { '/icon': null },
  trust_badges: { '/surface': 'default' },
}

type JsonSchema = {
  enum?: unknown[]
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  anyOf?: JsonSchema[]
  oneOf?: JsonSchema[]
  allOf?: JsonSchema[]
}

/** `{pointer: enum}` of every choice under `schema` a document may leave out; a list's entries are `*`. */
function optionalChoices(schema: JsonSchema, pointer = '', required = true): Record<string, unknown[]> {
  const own = schema.enum && !required ? { [pointer]: schema.enum } : {}
  const named = new Set(schema.required ?? [])
  const nested = [
    ...Object.entries(schema.properties ?? {}).map(([key, value]) => optionalChoices(value, `${pointer}/${key}`, named.has(key))),
    ...(schema.items ? [optionalChoices(schema.items, `${pointer}/*`)] : []),
    ...[...schema.anyOf ?? [], ...schema.oneOf ?? [], ...schema.allOf ?? []].map(branch => optionalChoices(branch, pointer, required)),
  ]
  return Object.assign(own, ...nested)
}

const choices = Object.fromEntries(buildBlockCatalogue(definitions).blocks
  .filter(({ type }) => !NUXT_UI_TYPES.has(type))
  .map(block => [block.type, optionalChoices(block.schema as JsonSchema)] as const)
  .filter(([, found]) => Object.keys(found).length > 0))

describe('the optional choices of the real blocks', () => {
  it('say what each block draws when one is left out, for every one the catalogue serves and no other', () => {
    const stated = Object.fromEntries(Object.entries(LEFT_OUT).map(([type, pointers]) => [type, Object.keys(pointers).sort()]))
    const served = Object.fromEntries(Object.entries(choices).map(([type, pointers]) => [type, Object.keys(pointers).sort()]))

    expect(stated).toEqual(served)
  })

  it('never offer the value that draws what Default draws', () => {
    const offered = Object.entries(LEFT_OUT).flatMap(([type, pointers]) => Object.entries(pointers)
      .flatMap(([pointer, value]) => (value === null ? [] : typeof value === 'string' ? [value] : value)
        .filter(drawn => choices[type]?.[pointer]?.includes(drawn))
        .map(drawn => `${type} ${pointer}: ${drawn}`)))

    expect(offered).toEqual([])
  })
})
