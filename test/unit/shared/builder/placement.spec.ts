import { describe, expect, it } from 'vitest'
import cases from '~~/test/fixtures/builder/placement-cases.json'
import { builderPlacementAllowed } from '~~/shared/builder/placement'

/**
 * Where a section may sit, as the editor's library filters it. The cases are
 * `test/fixtures/builder/placement-cases.json`, which Django vendors with the
 * catalogue and holds its own `_placement_allowed` to as well: a change on
 * either side that the other does not make fails one of the two suites.
 */
describe('builderPlacementAllowed', () => {
  it.each(cases.map(({ groups, templates, anchorOf, document, allowed }) => [
    `groups ${JSON.stringify(groups)}, templates ${JSON.stringify(templates)}${anchorOf ? `, anchor of ${JSON.stringify(anchorOf)}` : ''} in ${document}`,
    { type: 'a_section', ...(groups && { groups }), ...(templates && { templates }), ...(anchorOf && { anchorOf }) },
    document,
    allowed,
  ] as const))('answers for %s as Django does', (_case, definition, document, allowed) => {
    expect(builderPlacementAllowed(definition, document)).toBe(allowed)
  })

  // Django refuses the same with `section_not_accepted`, by the catalogue's `templateAccepts`.
  it.each([
    ['rich_text', 'template:message', true],
    ['products_slider', 'template:message', false],
    ['newsletter_signup', 'template:message', false],
    ['products_slider', 'template:not-found', true],
    ['products_slider', 'template:content-page', true],
    ['products_slider', 'page:summer-sale', true],
  ])('lets %s on %s: %s', (type, document, allowed) => {
    expect(builderPlacementAllowed({ type }, document)).toBe(allowed)
  })

  // Django reads the same from the catalogue's `groupAccepts`.
  it.each([
    ['free_section', undefined, 'group:footer', true],
    ['free_section', undefined, 'group:header', true],
    ['free_section', undefined, 'group:mobile', false],
    ['header_menu', ['header'], 'group:header', true],
    ['free_section', undefined, 'template:home', true],
    ['rich_text', undefined, 'group:footer', false],
    ['footer_menu', ['footer'], 'group:footer', true],
    ['footer_menu', ['footer'], 'template:home', false],
  ])('lets %s (groups %j) in %s: %s', (type, groups, document, allowed) => {
    expect(builderPlacementAllowed({ type, ...(groups && { groups }) }, document)).toBe(allowed)
  })

  it('takes a page\'s own working part where only some sections go', () => {
    expect(builderPlacementAllowed({ type: 'message_result', anchorOf: ['message'] }, 'template:message')).toBe(true)
  })
})
