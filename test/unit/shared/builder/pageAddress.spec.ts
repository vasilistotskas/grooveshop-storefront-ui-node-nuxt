import { describe, expect, it } from 'vitest'
import cases from '~~/test/fixtures/builder/page-address-cases.json'
import { isCustomPageSlug } from '~~/shared/utils/customPageSlug'
import { isStaticLayoutPageType } from '~~/shared/utils/staticLayoutRoutes'

/**
 * Whether the storefront has an address for `page:<slug>`: `/<slug>` for a
 * custom page (`isCustomPageSlug`) and the page type's own route for a page
 * type a static route renders. The cases are
 * `test/fixtures/builder/page-address-cases.json`, which Django vendors with
 * the catalogue and holds its own refusal of an unserved page key to
 * (`builder.page_address`): a change to one rule that the other lacks fails a
 * suite. Every slug in it is design-independent: a page type that only
 * one design has is no case.
 */
describe('the address a page key has', () => {
  it.each(cases.map(({ slug, served }) => [slug, served] as const))('%s is served: %s, as Django answers', (slug, served) => {
    expect(isStaticLayoutPageType(slug) || isCustomPageSlug(slug)).toBe(served)
  })
})
