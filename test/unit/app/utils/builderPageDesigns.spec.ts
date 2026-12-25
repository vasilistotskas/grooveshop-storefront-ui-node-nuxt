import { describe, expect, it } from 'vitest'
import { builderDesignSections, builderPageDesigns, builderPageFromDesign } from '~/utils/builderPageDesigns'
import { builderDocumentNodes } from '~/utils/builderWorkingCopy'
import { parseDocument } from '~~/shared/builder/document'
import { realBlocks } from '~~/test/helpers/realBlocks'

/** What "New page" sends for a design, in a store with some of its features and languages. */
const blocks = new Map(realBlocks.map(block => [block.type, block]))
let counter = 0
const newId = () => `fresh-${++counter}`

const pageOf = (name: string, { off = [], locales = ['el', 'en'] }: { off?: string[], locales?: string[] } = {}) =>
  builderPageFromDesign(builderPageDesigns.get(name)!, { blocks, featureOn: feature => !off.includes(feature), locales, newId })
const typesOf = ({ draft }: BuilderWorkingCopy) => draft.order.map(id => draft.sections[id]!.type.split('@')[0])

describe('a page made from a design', () => {
  it.each([...builderPageDesigns.keys()])('is %s whole, every node under an id of its own and its translations with it', (name) => {
    const design = builderPageDesigns.get(name)!
    const page = pageOf(name)
    const ids = builderDocumentNodes(page.draft).map(({ id }) => id)

    expect(typesOf(page)).toEqual(builderDesignSections(design))
    expect(ids.every(id => id.startsWith('fresh-'))).toBe(true)
    // Read as the store reads it: a part under an id not derived from its section's would be left out.
    expect(parseDocument(page.draft, 'page', blocks, { featureOn: () => true }).sections).toEqual(page.draft.sections)
    const texts = (nodes: { id: string }[], overlay: BuilderOverlay) => nodes.map(({ id }) => overlay.en![id])
    expect(texts(builderDocumentNodes(page.draft), page.i18n)).toEqual(texts(builderDocumentNodes(design.document), design.i18n))
    expect(Object.keys(page.i18n.en!).filter(id => !ids.includes(id))).toEqual([])
  })

  it('shares no id with another page of the same design', () => {
    const [first, second] = [pageOf('story'), pageOf('story')].map(page => builderDocumentNodes(page.draft).map(({ id }) => id))

    expect(first!.filter(id => second!.includes(id))).toEqual([])
  })

  it('leaves out the sections of a store feature that is off, with their translations', () => {
    const page = pageOf('campaign', { off: ['promotions', 'catalogue'] })

    expect(typesOf(page)).toEqual(['hero_banner', 'features_grid', 'faq', 'cta_banner'])
    expect(Object.keys(page.draft.sections)).toEqual(page.draft.order)
    const ids = builderDocumentNodes(page.draft).map(({ id }) => id)
    expect(Object.keys(page.i18n.en!).filter(id => !ids.includes(id))).toEqual([])
  })

  it('brings only the languages the store serves', () => {
    expect(pageOf('visit', { locales: ['el'] }).i18n).toEqual({})
  })
})
