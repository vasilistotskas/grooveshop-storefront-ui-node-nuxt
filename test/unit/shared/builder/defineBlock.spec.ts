import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderField } from '~~/shared/builder/fields'
import type { BlockConfig, BlockUpgrade } from '~~/shared/types/builder'

const schema = z.object({ title: z.string(), items: z.array(z.string()).optional() })

const define = (overrides: Partial<BlockConfig> = {}) => defineBlock({
  type: 'banner',
  version: 1,
  kinds: ['section'],
  schema,
  ...overrides,
})

describe('defineBlock', () => {
  it('fills in the defaults of everything a block may leave out', () => {
    const block = define()

    expect(block).toMatchObject({
      type: 'banner',
      version: 1,
      translatable: [],
      refs: {},
      limits: {},
      children: { allowed: [] },
      childList: {},
      editor: {},
    })
    expect(block.schema).toBe(schema)
  })

  it('keeps what a block declares', () => {
    const block = define({
      kinds: ['section', 'block'],
      translatable: ['/title'],
      refs: { '/items': 'product' },
      limits: { maxBlocks: 6, maxPerTemplate: 2 },
      children: { allowed: ['slide'], maxDepth: 1 },
      childList: { slide: 'slides' },
      groups: ['marketing'],
      templates: ['home'],
      feature: 'loyalty',
      deprecated: true,
      editor: { title: ['title'] },
    })

    expect(block).toMatchObject({
      kinds: ['section', 'block'],
      translatable: ['/title'],
      refs: { '/items': 'product' },
      limits: { maxBlocks: 6, maxPerTemplate: 2 },
      children: { allowed: ['slide'], maxDepth: 1 },
      groups: ['marketing'],
      templates: ['home'],
      feature: 'loyalty',
      deprecated: true,
      childList: { slide: 'slides' },
      editor: { title: ['title'] },
    })
  })

  it.each(['Banner', '1banner', 'hero-banner', 'banner@1', ''])('refuses the type %j', (type) => {
    expect(() => define({ type })).toThrow(/lower snake case/)
  })

  it.each([0, -1, 1.5, Number.NaN])('refuses the version %s', (version) => {
    expect(() => define({ version })).toThrow(/integer of 1 or more/)
  })

  describe('designs', () => {
    const base = { type: 'only', version: 1, kinds: ['section'] as ['section'], schema: z.object({}) }

    it('keeps the designs a block exists for, and none when it names none', () => {
      expect(defineBlock({ ...base, designs: ['webside'] }).designs).toEqual(['webside'])
      expect(defineBlock(base).designs).toBeUndefined()
    })

    it.each([
      ['an empty list', []],
      ['a repeated design', ['webside', 'webside']],
      ['a name that is no tenant schema', ['web-side']],
    ])('refuses %s', (_case, designs) => {
      expect(() => defineBlock({ ...base, designs })).toThrow('defineBlock(only): designs')
    })
  })

  it('refuses a repeated kind', () => {
    expect(() => define({ kinds: ['section', 'section'] })).toThrow(/distinct/)
  })

  describe('pointers', () => {
    it('accept a nested pointer whose first segment is a setting', () => {
      expect(() => define({ translatable: ['/items/0'] })).not.toThrow()
    })

    it('refuse a translatable pointer that names no setting', () => {
      expect(() => define({ translatable: ['/missing'] })).toThrow(/\/missing names no setting/)
    })

    it('refuse a ref pointer that names no setting', () => {
      expect(() => define({ refs: { '/missing': 'product' } })).toThrow(/\/missing names no setting/)
    })
  })

  describe('upgrade', () => {
    const step: BlockUpgrade = body => body

    it('takes consecutive steps ending at the step to the current version', () => {
      expect(() => define({ version: 3, upgrade: { 1: step, 2: step } })).not.toThrow()
      expect(() => define({ version: 3, upgrade: { 2: step } })).not.toThrow()
    })

    it('refuses a gap, a step to nowhere and a step that stops short', () => {
      expect(() => define({ version: 4, upgrade: { 1: step, 3: step } })).toThrow(/consecutive/)
      expect(() => define({ version: 2, upgrade: { 2: step } })).toThrow(/consecutive versions below 2/)
      expect(() => define({ version: 3, upgrade: { 1: step } })).toThrow(/must end with 2/)
    })
  })

  it.each([0, 3, 1.5])('refuses children.maxDepth %s: the document nests three levels', (maxDepth) => {
    expect(() => define({ children: { allowed: [], maxDepth } })).toThrow(/maxDepth/)
  })

  describe('childList', () => {
    const blocks = { children: { allowed: ['slide', 'badge'] } }

    it('names the list prop each allowed child feeds', () => {
      expect(define({ ...blocks, childList: { slide: 'slides', badge: 'badges' } }).childList).toEqual({ slide: 'slides', badge: 'badges' })
    })

    it('refuses a child that is not allowed', () => {
      expect(() => define({ ...blocks, childList: { other: 'others' } })).toThrow(/"other", which is not an allowed child/)
    })

    it('refuses a prop that is not a camelCase name', () => {
      expect(() => define({ ...blocks, childList: { slide: 'Slides' } })).toThrow(/camelCase/)
    })

    it('refuses a prop that two children share or a setting already uses', () => {
      expect(() => define({ ...blocks, childList: { slide: 'items', badge: 'items' } })).toThrow(/distinct/)
      expect(() => define({ ...blocks, childList: { slide: 'items' }, schema: z.object({ items: z.string() }) })).toThrow(/not a setting/)
    })
  })

  describe('editor.designSettings', () => {
    const designSchema = z.object({ title: z.string(), subtitle: z.string().optional(), items: z.array(z.string()).optional() })

    it('keeps the settings each design draws', () => {
      expect(define({ schema: designSchema, editor: { designSettings: { webside: ['title', 'items'] } } }).editor.designSettings).toEqual({ webside: ['title', 'items'] })
    })

    it('keeps the static parts a design draws, by slot', () => {
      expect(define({ schema: designSchema, static: { seeAllButton: 'button' }, editor: { designSettings: { webside: ['title', 'seeAllButton'] } } }).editor.designSettings)
        .toEqual({ webside: ['title', 'seeAllButton'] })
    })

    it.each([
      ['a setting the schema does not have', { webside: ['title', 'heading'] }, /designSettings.webside must list distinct settings of the schema and static slots/],
      ['a repeated setting', { webside: ['title', 'title'] }, /designSettings.webside must list distinct settings of the schema and static slots/],
      ['a name that is no tenant schema', { 'web-side': ['title'] }, /names "web-side", which is not a design/],
      ['a design that leaves out a required setting', { webside: ['subtitle'] }, /leaves out the required title/],
    ])('refuses %s', (_case, designSettings, message) => {
      expect(() => define({ schema: designSchema, editor: { designSettings } })).toThrow(message)
    })

    it('refuses a design the block is not drawn in', () => {
      expect(() => define({ schema: designSchema, designs: ['webside'], editor: { designSettings: { other: ['title'] } } })).toThrow(/names "other", which is not a design that draws the block/)
    })
  })

  it('refuses an editor title that names no setting', () => {
    expect(() => define({ editor: { title: ['title', 'heading'] } })).toThrow(/editor.title names "heading"/)
  })

  it('refuses a repeated preset id', () => {
    expect(() => define({ presets: [{ id: 'a' }, { id: 'a' }] })).toThrow(/preset ids/)
  })

  it('names the block in every refusal', () => {
    expect(() => define({ version: 0 })).toThrow(/^defineBlock\(banner\): /)
  })

  describe('legacyImages', () => {
    const images = z.object({
      imageUrl: z.string().optional(),
      imageAlt: z.string().optional(),
      image: builderField.ref('media', { onMissing: 'empty' }).optional(),
      urls: z.array(z.string()).optional(),
      artworks: z.array(builderField.ref('media', { onMissing: 'empty' })).optional(),
      other: builderField.ref('product', { onMissing: 'empty' }).optional(),
    })
    const withImages = (legacyImages: BlockConfig['legacyImages']) => define({ schema: images, legacyImages })

    it('keeps a declaration of a URL and of a list', () => {
      const legacyImages = [{ from: '/imageUrl', to: '/image', alt: '/imageAlt' }, { from: '/urls/*', to: '/artworks/*' }] as const

      expect(withImages(legacyImages).legacyImages).toEqual(legacyImages)
    })

    it('refuses a pointer that is not a top-level setting or every entry of a list', () => {
      expect(() => withImages([{ from: '/imageUrl/deep', to: '/image' }])).toThrow(/both name a top-level setting/)
    })

    it('refuses a list mapped to a single setting, and the reverse', () => {
      expect(() => withImages([{ from: '/urls/*', to: '/image' }])).toThrow(/both name a top-level setting/)
      expect(() => withImages([{ from: '/imageUrl', to: '/artworks/*' }])).toThrow(/both name a top-level setting/)
    })

    it('refuses a setting the schema does not have', () => {
      expect(() => withImages([{ from: '/missing', to: '/image' }])).toThrow(/names a setting the schema does not have/)
      expect(() => withImages([{ from: '/imageUrl', to: '/image', alt: '/missing' }])).toThrow(/names a setting the schema does not have/)
    })

    it('refuses a successor that is not a media reference', () => {
      expect(() => withImages([{ from: '/imageUrl', to: '/other' }])).toThrow(/must be a media reference/)
      expect(() => withImages([{ from: '/imageUrl', to: '/imageAlt' }])).toThrow(/must be a media reference/)
    })

    it('refuses an alt text for a list', () => {
      expect(() => withImages([{ from: '/urls/*', to: '/artworks/*', alt: '/imageAlt' }])).toThrow(/no alt text of its own/)
    })
  })
})
