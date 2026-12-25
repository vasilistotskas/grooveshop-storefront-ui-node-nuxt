import { describe, expect, it } from 'vitest'
import cases from '~~/test/fixtures/builder/page-address-cases.json'
import { buildDesignCatalogue } from '~~/server/utils/builderCatalogue'
import { OWN_DESIGN_SCHEMAS } from '~~/shared/theme/design'
import { STATIC_LAYOUT_ROUTES } from '~~/shared/utils/staticLayoutRoutes'
import type { RecordLayoutTemplate, StaticLayoutRoute } from '~~/shared/utils/staticLayoutRoutes'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * Whether the storefront has an address for `page:<slug>`, per design, as the
 * store's catalogue states it: the slug is one of its `templates` (the page
 * type's own route) or matches `pageSlugPattern` and is not one of its
 * `reservedSegments` (`/<slug>`). Django takes a new page at the second kind of
 * address only (`builder.storefront.Catalogue.takes_page`): a template's name is
 * refused. The cases are `test/fixtures/builder/page-address-cases.json`, which
 * Django vendors and runs, less the templates, over its own pinned copy of each
 * design's catalogue: a catalogue or a rule that changes on one side without the
 * other fails a suite.
 *
 * A case names the designs that serve the slug (`servedOn`): a page type only
 * one design has, `what-is-microlearning`, is served there and refused on the
 * others.
 */
const DESIGNS = [...new Set([
  'default',
  ...realBlocks.flatMap(definition => definition.designs ?? []),
  ...OWN_DESIGN_SCHEMAS,
  ...Object.values(STATIC_LAYOUT_ROUTES).flatMap((route: StaticLayoutRoute | RecordLayoutTemplate) => route.designs ?? []),
])].sort()

function catalogueServes(design: string, slug: string): boolean {
  const { templates, reservedSegments, pageSlugPattern } = buildDesignCatalogue(realBlocks, design)
  return templates.includes(slug) || (new RegExp(pageSlugPattern).test(slug) && !reservedSegments.includes(slug))
}

describe('the address a page key has, per design catalogue', () => {
  it('names every design the build serves a catalogue of', () => {
    expect(DESIGNS).toEqual(['default', 'webside'])
    expect(cases.flatMap(({ servedOn }) => servedOn).every(design => DESIGNS.includes(design))).toBe(true)
  })

  it.each(DESIGNS.flatMap(design => cases.map(({ slug, servedOn }) => [design, slug, servedOn.includes(design)] as const)))('on %s, %s is served: %s, as Django answers', (design, slug, served) => {
    expect(catalogueServes(design, slug)).toBe(served)
  })
})
