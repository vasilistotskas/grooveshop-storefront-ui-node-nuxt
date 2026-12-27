import { describe, expect, it } from 'vitest'
import { buildBlockCatalogue, buildDesignCatalogue, definitionsForDesign } from '~~/server/utils/builderCatalogue'
import { parseDocument } from '~~/shared/builder/document'
import { BUILDER_DOCUMENT_ROOTS } from '~~/shared/builder/documentRoots'
import { linkPointers } from '~~/shared/builder/linkPointers'
import { PAGE_ANCHORS } from '~~/shared/utils/staticLayoutRoutes'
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

  // The page draws the anchor `PAGE_ANCHORS` names; the block says which templates hold it.
  it('name one anchor for each page type that has one, the block and the page alike', () => {
    const byBlock = definitions.flatMap(({ type, anchorOf = [] }) => anchorOf.map(template => [template, type]))

    expect(Object.fromEntries(byBlock)).toEqual(PAGE_ANCHORS)
    expect(byBlock).toHaveLength(Object.keys(PAGE_ANCHORS).length)
  })

  it('give each template with an anchor a document that holds it, the product page its reviews and suggestions in the design\'s order, and the cart its suggestions', () => {
    const { templateDefaults } = buildDesignCatalogue(definitions, 'default')
    const { product, cart, ...forms } = templateDefaults

    expect(forms).toEqual(Object.fromEntries(Object.entries(PAGE_ANCHORS).filter(([template]) => template !== 'product' && template !== 'cart').map(([template, type]) => [template, {
      sections: { [type]: { type: `${type}@${registry.get(type)!.version}`, settings: {} } },
      order: [type],
    }])))
    expect(product).toEqual({
      sections: {
        product_main: { type: 'product_main@1', settings: {}, blocks: { 'product_main-extras': { type: 'element_group@1', settings: {} } }, blockOrder: ['product_main-extras'] },
        product_reviews: { type: 'product_reviews@1', settings: {} },
        product_suggestions: { type: 'product_suggestions@1', settings: {} },
      },
      order: ['product_main', 'product_reviews', 'product_suggestions'],
    })
    expect(cart).toEqual({
      sections: {
        cart_main: { type: 'cart_main@1', settings: {}, blocks: { 'cart_main-extras': { type: 'element_group@1', settings: {} } }, blockOrder: ['cart_main-extras'] },
        product_suggestions: { type: 'product_suggestions@1', settings: {} },
      },
      order: ['cart_main', 'product_suggestions'],
    })
    expect(buildDesignCatalogue(definitions, 'webside').templateDefaults.product!.order).toEqual(['product_main', 'product_suggestions', 'product_reviews'])
    for (const document of Object.values(templateDefaults)) {
      const skipped: unknown[] = []
      expect(parseDocument(document, 'template', registry, { featureOn: () => false, onSkip: skip => skipped.push(skip) }).order).toEqual(document.order)
      expect(skipped).toEqual([])
    }
  })

  it('tell Django which pages open with their anchor: what a visitor came to read, before what a store adds', () => {
    expect(buildDesignCatalogue(definitions, 'default').templatesAnchorFirst).toEqual(['account', 'account-page', 'blog-post', 'cart', 'checkout', 'checkout-success', 'content-page', 'message', 'not-found', 'product', 'sign-in', 'sign-up'])
    expect(buildDesignCatalogue(definitions, 'webside').templatesAnchorFirst).toEqual(['account', 'account-page', 'blog-post', 'cart', 'checkout', 'checkout-success', 'content-page', 'message', 'not-found', 'product', 'sign-in', 'sign-up'])
  })

  it('tell Django the only sections a message, the cart, the checkout, the account and the sign-in take: none that asks for an address or loads another site, and on the cart alone the products suggested with it', () => {
    const words = ['cta_banner', 'divider', 'faq', 'media_text', 'rich_text', 'spacer', 'store_assurances', 'trust_badges']
    const accepts = {
      'account': words,
      'account-page': words,
      'checkout': words,
      'checkout-success': words,
      'sign-in': words,
      'sign-up': words,
      'cart': ['cta_banner', 'divider', 'faq', 'media_text', 'product_suggestions', 'rich_text', 'spacer', 'store_assurances', 'trust_badges'],
      'message': words,
    }
    expect(buildDesignCatalogue(definitions, 'default').templateAccepts).toEqual(accepts)
    expect(buildDesignCatalogue(definitions, 'webside').templateAccepts).toEqual(accepts)
  })

  it('give the pages that sell, that state the law and that act on a mail an anchor with no setting and no feature, so no edit can hide a part of it', () => {
    for (const type of ['gift_card_purchase', 'content_text', 'message_result', 'not_found', 'offers_listing', 'loyalty_programme']) {
      const block = definitions.find(definition => definition.type === type)!
      expect([type, Object.keys(block.schema.shape), Object.keys(block.static), block.children.allowed, block.feature]).toEqual([type, [], [], [], undefined])
    }
  })

  it('carry each block purpose into the catalogue', () => {
    const { blocks } = buildBlockCatalogue(definitions)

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

  it('state the rule that a hero\'s long subheading is for the layout that keeps its paragraphs, for Django and for the parse alike', () => {
    const hero = buildBlockCatalogue(definitions).blocks.find(block => block.type === 'hero_banner')!
    const taken = (settings: Record<string, unknown>) =>
      Object.keys(parseDocument({ sections: { s1: { type: 'hero_banner@5', settings } }, order: ['s1'] }, 'page', registry, { featureOn: () => true }).sections)

    expect(hero.schema).toMatchObject({
      if: { properties: { layout: { const: 'split' } }, required: ['layout'] },
      else: { properties: { subheading: { maxLength: 500 } } },
    })
    expect(['split', 'ring', 'card', 'type', undefined].map(layout => taken({ layout, subheading: 'α'.repeat(501) }))).toEqual([['s1'], [], [], [], []])
    expect([taken({ subheading: 'α'.repeat(500) }), taken({ layout: 'split', subheading: 'α'.repeat(1501) })]).toEqual([['s1'], []])
  })

  it('keep what a design does not draw out of that design catalogue, and miss nothing it draws', () => {
    const types = (design?: string) => definitionsForDesign(definitions, design).map(block => block.type)

    expect(types('webside')).toEqual(expect.arrayContaining(['about_content', 'vision_content', 'what_is_microlearning', 'why_microlearning']))
    for (const design of ['webside', 'ekfyseosfyteias', 'demo']) {
      expect(types(design)).toEqual(expect.arrayContaining(['contact_panel', 'partner_strip', 'partner', 'pull_quote']))
    }
    expect(types('ekfyseosfyteias')).not.toContain('about_content')
    expect(types('demo')).not.toContain('about_content')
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
