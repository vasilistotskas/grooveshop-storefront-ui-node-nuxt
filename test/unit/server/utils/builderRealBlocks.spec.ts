import { describe, expect, it } from 'vitest'
import { buildBlockCatalogue, definitionsForDesign } from '~~/server/utils/builderCatalogue'
import { parseDocument } from '~~/shared/builder/document'
import { BUILDER_DOCUMENT_ROOTS } from '~~/shared/builder/documentRoots'
import { linkPointers } from '~~/shared/builder/linkPointers'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * Rules every REAL block of `app/blocks` keeps, whatever it is. The unit
 * project's `#builder-blocks` is a fixture set, so these read the files
 * themselves (`test/helpers/realBlocks.ts`).
 */
const definitions = realBlocks
const registry = new Map(definitions.map(block => [block.type, block]))

/** `link` is `pointer`, or lies under it (`*` matches one segment either way). */
const overlaps = (link: string, pointer: string) => {
  const a = link.split('/')
  const b = pointer.split('/')
  return b.length <= a.length && b.every((part, index) => part === a[index] || part === '*' || a[index] === '*')
}

describe('the real blocks', () => {
  it('make a consistent catalogue', () => {
    const { blocks } = buildBlockCatalogue(definitions)

    expect(blocks.map(block => block.type)).toEqual(definitions.map(block => block.type).sort())
  })

  it('each say what they look like and when to use them, and the catalogue carries it', () => {
    const { blocks } = buildBlockCatalogue(definitions)

    expect(definitions.filter(block => block.purpose.trim() === '').map(block => block.type)).toEqual([])
    expect(blocks.map(block => [block.type, block.purpose])).toEqual(definitions.map(block => [block.type, block.purpose]).sort(([a], [b]) => (a! < b! ? -1 : 1)))
  })

  it('never let a link be translated: no link setting is, or sits under, a translatable pointer', () => {
    const found = definitions.flatMap(block => block.linkRefs.flatMap(link =>
      block.translatable.filter(pointer => overlaps(link, pointer)).map(pointer => `${block.type}: ${link} under ${pointer}`)))

    expect(found).toEqual([])
  })

  it('never let a document root\'s link be translated either', () => {
    const found = Object.entries(BUILDER_DOCUMENT_ROOTS).flatMap(([kind, root]) => linkPointers(root!.schema).flatMap(link =>
      root!.translatable.filter(pointer => overlaps(link, pointer)).map(pointer => `${kind}: ${link} under ${pointer}`)))

    expect(found).toEqual([])
  })

  it('mark rich text so Django sanitises it on save', () => {
    const richText = buildBlockCatalogue(definitions).blocks.find(block => block.type === 'rich_text')!

    expect(richText.schema).toMatchObject({ properties: { content: { contentMediaType: 'text/html' } } })
  })

  it('require an image on gallery_image in the catalogue', () => {
    const block = buildBlockCatalogue(definitions).blocks.find(candidate => candidate.type === 'gallery_image')!

    expect(block.schema.required).toContain('image')
  })

  it('state the rule that a trust badge needs a logo or an icon, for Django and for the parse alike', () => {
    const badge = buildBlockCatalogue(definitions).blocks.find(block => block.type === 'trust_badge')!
    const bare = { type: 'trust_badges@1', settings: {}, blocks: { a: { type: 'trust_badge@1', settings: { kind: 'custom', label: 'Bare' } } }, blockOrder: ['a'] }

    expect(badge.schema.anyOf).toEqual([{ required: ['image'] }, { required: ['icon'] }])
    expect(parseDocument({ sections: { s1: bare }, order: ['s1'] }, 'page', registry, { featureOn: () => true }).sections.s1).not.toHaveProperty('blocks')
  })

  it('keep what a design does not draw out of that design catalogue, and miss nothing it draws', () => {
    const types = (design?: string) => definitionsForDesign(definitions, design).map(block => block.type)

    expect(types('webside')).toEqual(expect.arrayContaining(['about_content', 'vision_content', 'what_is_microlearning', 'why_microlearning']))
    expect(types('webside')).not.toContain('contact_panel')
    expect(types('ekfyseosfyteias')).toEqual(expect.arrayContaining(['contact_panel', 'partner_strip', 'partner', 'pull_quote']))
    expect(types('ekfyseosfyteias')).not.toContain('about_content')
    expect(types('demo')).not.toContain('about_content')
    expect(types('demo')).not.toContain('partner_strip')
    expect(types()).toHaveLength(definitions.length)
  })

  it('make a consistent catalogue of every design: no section allows a child its design does not have', () => {
    for (const design of [undefined, 'webside', 'ekfyseosfyteias', 'demo']) {
      expect(() => buildBlockCatalogue(definitionsForDesign(definitions, design)), String(design)).not.toThrow()
    }
  })

  it('leave a search bar out of a store without the catalogue, as every block that reads it', () => {
    const page = { sections: { s1: { type: 'search_bar@1', settings: {} } }, order: ['s1'] }
    const parse = (catalogueOn: boolean) => parseDocument(page, 'page', registry, { featureOn: feature => feature !== 'catalogue' || catalogueOn })

    expect(parse(true).order).toEqual(['s1'])
    expect(parse(false).order).toEqual([])
  })

  it('are closed: a key the schema does not name is refused, by Django and by the parse', () => {
    for (const block of buildBlockCatalogue(definitions).blocks) {
      expect(block.schema.additionalProperties, block.type).toBe(false)
    }
  })
})
