import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderDocumentRootsFor, themeContrastRulesFor } from '~~/shared/builder/documentRoots'
import { themeActionShadesFor, themeDefaultsFor } from '~~/shared/theme/defaults'
import { builderField } from '~~/shared/builder/fields'
import { builderBlocks, builderCatalogueDocument, buildBlockCatalogue, buildDesignCatalogue } from '~~/server/utils/builderCatalogue'
import { fixtureBlocks, promoBanner, promoItem } from '~~/test/fixtures/builder/blocks'
import { builderIconSets } from '~~/server/utils/builderIcons'
import { BUILDER_PAGE_HEADING_MAX_LENGTH } from '~~/shared/constants/builder'
import { BUILDER_ICONS } from '~~/shared/builder/icons'
import elLabels from '~/builder/labels/el.json'
import enLabels from '~/builder/labels/en.json'
import { shortCatalogue } from '~~/shared/builder/shortCatalogue'

const blockOf = (type: string) => buildBlockCatalogue([promoBanner, promoItem]).blocks.find(block => block.type === type)!

describe('buildBlockCatalogue', () => {
  it('states each block the way the contract with Django does', () => {
    expect(blockOf('promo_banner')).toEqual({
      type: 'promo_banner',
      purpose: 'A block for a test.',
      version: 2,
      accepts: [2],
      schema: expect.objectContaining({ type: 'object' }),
      translatable: ['/title', '/note/text'],
      refs: { '/productId': 'product' },
      linkRefs: [],
      limits: { maxPerTemplate: 3 },
      children: { allowed: ['promo_item'], maxDepth: 1 },
      kinds: ['section'],
      groups: ['marketing'],
      templates: ['home'],
      upgrade: { 1: [{ do: 'rename', at: '/heading', to: '/title' }] },
    })
  })

  it('leaves out what a block does not set (upgrade, groups, templates, feature, deprecated, maxDepth) and what only the editor reads', () => {
    expect(blockOf('promo_item')).toEqual({
      type: 'promo_item',
      purpose: 'A block for a test.',
      version: 1,
      accepts: [1],
      schema: expect.any(Object),
      translatable: ['/label'],
      refs: {},
      linkRefs: ['/href'],
      limits: { maxBlocks: 4 },
      children: { allowed: [] },
      kinds: ['block'],
    })
  })

  it('lists the link settings of a block, whatever their depth, as `linkRefs`', () => {
    const linked = defineBlock({
      type: 'linked',
      purpose: 'A block for a test.',
      version: 1,
      kinds: ['section'],
      schema: z.object({
        ctaLink: builderField.link().optional(),
        prompt: z.object({ ctaLink: builderField.link().optional() }).optional(),
        slides: z.array(z.object({ to: builderField.link() })).optional(),
        heading: builderField.text(10).optional(),
      }),
    })
    const block = buildBlockCatalogue([linked]).blocks[0]!

    expect(block.linkRefs).toEqual(['/ctaLink', '/prompt/ctaLink', '/slides/*/to'])
    expect(block.schema).toMatchObject({ properties: { ctaLink: { 'x-builder-link': true, 'anyOf': expect.any(Array) } } })
  })

  it('marks a deprecated block and carries its feature gate', () => {
    const old = defineBlock({ type: 'old', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({}), deprecated: true, feature: 'loyalty' })

    expect(buildBlockCatalogue([old]).blocks[0]).toMatchObject({ deprecated: true, feature: 'loyalty' })
  })

  describe('the settings schema', () => {
    const { schema } = blockOf('promo_banner') as { schema: Record<string, any> }

    it('is JSON Schema of draft 2020-12', () => {
      expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
    })

    it('is closed at every level: an unknown key is refused', () => {
      expect(schema.additionalProperties).toBe(false)
      expect(schema.properties.note.additionalProperties).toBe(false)
    })

    it('describes what is saved: a field with a default may be absent', () => {
      expect(schema.required).toEqual(['title'])
      expect(schema.properties.tone).toMatchObject({ enum: ['info', 'accent'], default: 'info' })
    })

    it('carries the rules of the fields', () => {
      expect(schema.properties.title).toMatchObject({ type: 'string', maxLength: 80 })
      expect(schema.properties.productId).toMatchObject({ type: 'integer' })
      // A link is one of three closed shapes: an external URL, a fixed route, a record.
      expect(blockOf('promo_item').schema).toMatchObject({
        properties: {
          href: {
            'x-builder-link': true,
            'anyOf': [
              { required: ['href'], additionalProperties: false, properties: { href: { type: 'string', pattern: '^https:\\/\\/' } } },
              { required: ['route'], additionalProperties: false, properties: { route: { enum: expect.arrayContaining(['/offers', '/account/signup']) } } },
              { required: ['ref'], additionalProperties: false, properties: { ref: { oneOf: expect.any(Array) } } },
            ],
          },
        },
      })
    })

    it('leaves a free-form map as it is', () => {
      const free = defineBlock({ type: 'free', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({ extra: z.record(z.string(), z.string()) }) })

      expect(buildBlockCatalogue([free]).blocks[0]!.schema).toMatchObject({
        properties: { extra: { type: 'object', additionalProperties: { type: 'string' } } },
      })
    })

    it('refuses a setting JSON Schema cannot state, instead of publishing a gap', () => {
      const bad = defineBlock({ type: 'bad', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({ when: z.date() }) })

      expect(() => buildBlockCatalogue([bad])).toThrow(/date/i)
    })
  })

  describe('the hash', () => {
    it('is 16 hex digits and stays the same for the same blocks, whatever their order', () => {
      const one = buildBlockCatalogue([promoBanner, promoItem])
      const other = buildBlockCatalogue([promoItem, promoBanner])

      expect(one.hash).toMatch(/^[0-9a-f]{16}$/)
      expect(other).toEqual(one)
    })

    it('changes when a block does', () => {
      const changed = defineBlock({ ...promoItem, schema: z.object({ label: z.string().max(41) }) })

      expect(buildBlockCatalogue([promoBanner, changed]).hash).not.toBe(buildBlockCatalogue([promoBanner, promoItem]).hash)
    })

    it('is that of an empty catalogue when no block is defined', () => {
      expect(buildBlockCatalogue([])).toEqual({ hash: expect.stringMatching(/^[0-9a-f]{16}$/), blocks: [], dataLimits: expect.any(Object), documentKinds: expect.any(Object), templates: expect.any(Array), templatesWithoutAddress: expect.any(Array), templateRoutes: expect.any(Object), templateDefaults: {}, templatesAnchorFirst: [], templateAccepts: {}, groupAnchors: {}, groupDefaults: {}, groupAccepts: {}, reservedSegments: expect.any(Array), pageSlugPattern: expect.any(String), icons: expect.any(Array), iconSets: builderIconSets, formerIcons: expect.any(Object) })
    })

    it('states the segments no custom page can take, sorted, with the page types a static route renders', () => {
      const { reservedSegments } = buildBlockCatalogue([])

      expect(reservedSegments).toEqual(reservedSegments.toSorted())
      expect(reservedSegments).toEqual(expect.arrayContaining(['cart', 'api', 'mcp', 'el', 'en', 'home', 'blog-post', 'blog-post-middle', 'what-is-microlearning']))
    })

    it('changes when the reserved segments do', () => {
      expect(buildBlockCatalogue([], undefined, undefined, undefined, ['cart']).hash).not.toBe(buildBlockCatalogue([]).hash)
    })

    it('states the shape of a custom page slug, as a pattern JavaScript and Python both read', () => {
      expect(buildBlockCatalogue([]).pageSlugPattern).toBe('^[a-z0-9-]+$')
      expect(buildBlockCatalogue([], undefined, undefined, undefined, undefined, '^[a-z]+$').hash).not.toBe(buildBlockCatalogue([]).hash)
    })

    it('states the caps data settings live under, the numbers the storefront reads with', () => {
      expect(buildBlockCatalogue([]).dataLimits).toEqual({ maxPickedIds: 24, maxFilterIds: 5, maxQueryLimit: 24, maxQueriesPerDocument: 12 })
    })

    it('changes when what a document carries at its root does', () => {
      const roots = { page: { schema: z.object({ seoTitle: z.string().max(71).optional() }), translatable: ['/seoTitle'] as const } }

      expect(buildBlockCatalogue([], roots).hash).not.toBe(buildBlockCatalogue([]).hash)
    })
  })

  describe('documentKinds', () => {
    const { documentKinds } = buildBlockCatalogue([])

    it('states the root settings of a page and a template: their SEO copy and heading, translatable, limits as the model sets them, and whether the trail is left out', () => {
      expect(Object.keys(documentKinds)).toEqual(['page', 'template', 'theme'])
      expect(documentKinds.page).toEqual({
        schema: {
          $schema: 'https://json-schema.org/draft/2020-12/schema',
          type: 'object',
          properties: {
            seoTitle: { type: 'string', maxLength: 70 },
            seoDescription: { type: 'string', maxLength: 300 },
            seoKeywords: { type: 'string', maxLength: 255 },
            heading: { type: 'string', maxLength: BUILDER_PAGE_HEADING_MAX_LENGTH },
            hideTrail: { type: 'boolean' },
          },
          additionalProperties: false,
        },
        translatable: ['/seoTitle', '/seoDescription', '/seoKeywords', '/heading'],
        linkRefs: [],
      })
      expect(documentKinds.template).toEqual(documentKinds.page)
    })

    it('lists no kind that has no root settings: a group', () => {
      expect(documentKinds).not.toHaveProperty('group')
    })

    it('states the root of the theme: nothing in it translatable, with the contrast its colours must keep', () => {
      expect(documentKinds.theme).toMatchObject({ translatable: [], linkRefs: [], contrast: [...themeContrastRulesFor(null)], defaults: themeDefaultsFor(null) })
      expect(documentKinds.theme?.schema).toMatchObject({ type: 'object', required: ['colors', 'radius', 'fonts', 'container'], additionalProperties: false })
    })

    it('states, for a design, its own contrast rules and the theme a new store of it starts with', () => {
      const volt = buildBlockCatalogue([], builderDocumentRootsFor('demo')).documentKinds.theme

      expect(volt).toMatchObject({ contrast: [...themeContrastRulesFor('volt')], defaults: themeDefaultsFor('volt') })
      expect(buildBlockCatalogue([], builderDocumentRootsFor('demo')).hash).not.toBe(buildBlockCatalogue([], builderDocumentRootsFor('webside')).hash)
    })

    it('states, for the theme, the shade of the primary scale its design paints the action colour with, as the editor reads it', () => {
      expect(documentKinds.theme).toMatchObject({ actionShades: themeActionShadesFor(null) })
      expect(buildBlockCatalogue([], builderDocumentRootsFor('demo')).documentKinds.theme).toMatchObject({ actionShades: themeActionShadesFor('volt') })
      expect(documentKinds.page).not.toHaveProperty('actionShades')
    })

    it('states contrast only for a root that has rules: a page has none', () => {
      expect(documentKinds.page).not.toHaveProperty('contrast')
    })

    it('names the link settings of a root, as of a block, so Django indexes what they point at', () => {
      const root = { schema: z.object({ cta: builderField.link().optional() }), translatable: [] }

      expect(buildBlockCatalogue([], { page: root }).documentKinds.page?.linkRefs).toEqual(['/cta'])
    })
  })

  describe('templates', () => {
    it('lists the page types of the static routes, sorted: a layout of one is a template, any other a custom page', () => {
      expect(buildBlockCatalogue([]).templates).toEqual(['about', 'account', 'account-page', 'blog', 'blog-author', 'blog-categories', 'blog-category', 'blog-post', 'blog-post-middle', 'cart', 'checkout', 'checkout-success', 'contact', 'content-page', 'feedback', 'gift-cards', 'home', 'loyalty-program', 'message', 'not-found', 'offers', 'product', 'products', 'products-category', 'search', 'sign-in', 'sign-up', 'vision', 'what-is-microlearning', 'why-microlearning', 'withdrawal'])
    })

    it('names the templates no route renders by itself, so that no link offers them', () => {
      expect(buildBlockCatalogue([]).templatesWithoutAddress).toEqual(['account', 'account-page', 'blog-author', 'blog-category', 'blog-post', 'blog-post-middle', 'cart', 'checkout', 'checkout-success', 'content-page', 'message', 'not-found', 'product', 'products-category', 'sign-in', 'sign-up'])
    })

    it('names no templates without an address for a set that lists none of them', () => {
      expect(buildBlockCatalogue([], undefined, ['home', 'about']).templatesWithoutAddress).toEqual([])
    })

    it('states each addressed template route: path, Django snake_case features and whether it is indexed', () => {
      const { templates, templatesWithoutAddress, templateRoutes } = buildBlockCatalogue([])

      expect(Object.keys(templateRoutes)).toEqual(templates.filter(name => !templatesWithoutAddress.includes(name)))
      expect(templateRoutes).toEqual({
        'about': { path: '/about', features: [], indexed: true },
        'blog': { path: '/blog', features: ['blog'], indexed: true },
        'blog-categories': { path: '/blog/categories', features: ['blog'], indexed: true },
        'contact': { path: '/contact', features: [], indexed: true },
        'feedback': { path: '/feedback', features: ['feedback'], indexed: false },
        'gift-cards': { path: '/gift-cards', features: ['catalogue', 'gift_cards'], indexed: false },
        'home': { path: '/', features: [], indexed: true },
        'loyalty-program': { path: '/loyalty-program', features: ['loyalty'], indexed: true },
        'offers': { path: '/offers', features: ['promotions'], indexed: true },
        'products': { path: '/products', features: ['catalogue'], indexed: true },
        'search': { path: '/search', features: ['catalogue'], indexed: false },
        'vision': { path: '/vision', features: [], indexed: true },
        'what-is-microlearning': { path: '/what-is-microlearning', features: [], indexed: true },
        'why-microlearning': { path: '/why-microlearning', features: [], indexed: true },
        'withdrawal': { path: '/withdrawal', features: [], indexed: false },
      })
    })

    it('scopes templateRoutes to the design', () => {
      const defaultRoutes = buildDesignCatalogue([], 'default').templateRoutes
      const websideRoutes = buildDesignCatalogue([], 'webside').templateRoutes

      expect(defaultRoutes).not.toHaveProperty('what-is-microlearning')
      expect(defaultRoutes).not.toHaveProperty('why-microlearning')
      expect(websideRoutes['what-is-microlearning']).toEqual({ path: '/what-is-microlearning', features: [], indexed: true })
      expect(websideRoutes['why-microlearning']).toEqual({ path: '/why-microlearning', features: [], indexed: true })
    })

    it('is a top-level field, and the template kind keeps only its root settings; it is part of the hash', () => {
      expect(buildBlockCatalogue([]).documentKinds.template).not.toHaveProperty('keys')
      expect(buildBlockCatalogue([], undefined, ['home']).hash).not.toBe(buildBlockCatalogue([]).hash)
    })
  })

  // Django holds one icon outside a block too (a blog category's): it is
  // validated against this list, the one the builder's icon settings offer.
  describe('icons', () => {
    it('lists every icon the builder offers, as the stores save them, named in every language', () => {
      const { icons } = buildBlockCatalogue([])

      expect(icons.map(icon => icon.name)).toEqual([...BUILDER_ICONS])
      expect(icons.find(icon => icon.name === 'i-fa6-solid-robot')).toEqual({ name: 'i-fa6-solid-robot', labels: { el: elLabels.options.icon['i-fa6-solid-robot'], en: enLabels.options.icon['i-fa6-solid-robot'] } })
    })

    it('refuses an icon without a label, which Django would offer by its bare name', () => {
      expect(() => buildBlockCatalogue([], undefined, undefined, ['i-lucide-unlabelled'])).toThrow(/"i-lucide-unlabelled" has no el label/)
    })

    it('takes no inherited property of a label file for a label', () => {
      expect(() => buildBlockCatalogue([], undefined, undefined, ['toString'])).toThrow(/"toString" has no el label/)
    })

    it('has every icon it lists among the names an icon setting may hold', () => {
      const { icons, iconSets } = buildBlockCatalogue([])

      expect(icons.filter(({ name }) => !Object.entries(iconSets).some(([set, names]) => name.startsWith(`i-${set}-`) && names.includes(name.slice(`i-${set}-`.length))))).toEqual([])
    })

    it('is part of the hash', () => {
      expect(buildBlockCatalogue([], undefined, undefined, ['i-lucide-zap']).hash).not.toBe(buildBlockCatalogue([]).hash)
    })
  })

  describe('a contradictory set', () => {
    it('is refused when a type is defined twice', () => {
      expect(() => buildBlockCatalogue([promoItem, promoItem])).toThrow(/"promo_item" is defined twice/)
    })

    it('is refused when a child type is missing', () => {
      expect(() => buildBlockCatalogue([promoBanner])).toThrow(/allows "promo_item" inside it/)
    })

    it('is refused when a child type is a section only', () => {
      const sectionOnly = defineBlock({ ...promoItem, kinds: ['section'] })

      expect(() => buildBlockCatalogue([promoBanner, sectionOnly])).toThrow(/not a defined block of kind "block"/)
    })
  })
})

describe('this build\'s catalogue', () => {
  it('registers the blocks of the build by type', () => {
    expect([...builderBlocks.keys()]).toEqual(['promo_banner', 'promo_item', 'promo_rail', 'promo_picture', 'promo_button'])
  })

  it('serves the catalogue in its short form as JSON, with the hash of what it says', () => {
    const { hash, json } = builderCatalogueDocument
    const long = buildBlockCatalogue(fixtureBlocks)

    expect(json).toBe(JSON.stringify(shortCatalogue(long, {})))
    expect(hash).toBe(long.hash)
  })
})
