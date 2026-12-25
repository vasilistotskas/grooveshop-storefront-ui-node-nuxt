import { describe, expect, it } from 'vitest'
import { sectionPlacement } from '~/utils/sectionPlacement'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'

describe('sectionPlacement', () => {
  const page = (...types: string[]) => types.map(componentType => makeBuilderSection({ id: componentType, componentType }))

  it('puts what stands under the page\'s own content below it', () => {
    const sections = page('hero_banner', 'product_main', 'media_text')

    expect(sections.map((_, position) => sectionPlacement(sections, position))).toEqual(['top', 'top', 'below-content'])
  })

  it('lets every section of a page without a working part lead', () => {
    const sections = page('hero_banner', 'media_text')

    expect(sections.map((_, position) => sectionPlacement(sections, position))).toEqual(['top', 'top'])
  })
})
