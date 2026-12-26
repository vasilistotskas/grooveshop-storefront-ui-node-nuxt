import { describe, expect, it } from 'vitest'
import el from '~/builder/labels/el.json'
import { builderDesignSections, builderPageDesigns, builderPageFromDesign, builderPageNotes } from '~/utils/builderPageDesigns'
import { setNodeTranslation } from '~/utils/builderTranslation'
import { builderDocumentNodes, setNodeHidden, setNodeSetting } from '~/utils/builderWorkingCopy'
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

describe('the notes a design leaves on a page', () => {
  const left = (page: BuilderWorkingCopy) => builderPageNotes(page).map(({ node, locale }) => `${node.type.split('@')[0]} ${locale}`)

  it.each([...builderPageDesigns])('are found in %s as it starts, on every node that has one and no other', (name, design) => {
    const page = pageOf(name)
    const ids = builderDocumentNodes(page.draft).map(({ id }) => id)
    const noted = builderDocumentNodes(design.document).map(({ id }) => id in design.notes)

    expect(builderPageNotes(page).map(({ nodeId }) => nodeId)).toEqual(ids.filter((_, index) => noted[index]))
  })

  it('are gone once written over in every language, and are named by the one that is left', () => {
    const page = pageOf('visit')
    const [hero] = page.draft.order
    const greek = setNodeSetting(page, hero!, 'subheading', 'Στην Τσιμισκή 100.')
    const both = setNodeTranslation(greek, 'en', hero!, '/subheading', 'At 100 Tsimiski street.')

    expect([left(page)[0], left(greek)[0], left(both)[0]]).toEqual(['hero_banner el', 'hero_banner en', 'feature_item el'])
  })

  it('are left by an element too, as it was added, until they are written over', () => {
    const page: BuilderWorkingCopy = { draft: { sections: { s: { type: 'free_section@1', settings: {}, blocks: {
      w: { type: 'modal@1', settings: { title: el.presets.modal.default.title } },
      t: { type: 'text@1', settings: { content: el.presets.text.default.content } },
      b: { type: 'button@1', settings: { label: el.presets.button.default.label } },
    }, blockOrder: ['w', 't', 'b'] } }, order: ['s'] }, i18n: {} }

    expect(left(page)).toEqual(['modal el', 'text el'])
    expect(left(setNodeSetting(page, 'w', 'title', 'Μεγέθη'))).toEqual(['text el'])
  })

  it('do not count on a hidden section, which is not published', () => {
    const page = pageOf('visit')
    const [hero, , , tips] = page.draft.order

    expect(left(setNodeHidden(setNodeHidden(page, hero!, true), tips!, true))).toEqual(['contact_panel el'])
  })

  it('are not found on a page that holds none', () => {
    const page: BuilderWorkingCopy = { draft: { sections: { hero: { type: 'hero_banner@5', settings: { heading: 'Η ιστορία μας' } } }, order: ['hero'] }, i18n: {} }

    expect(left(page)).toEqual([])
  })
})
