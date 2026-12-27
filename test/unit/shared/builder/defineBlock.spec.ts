import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { defineBlock } from '~~/shared/builder/defineBlock'
import type { BlockConfig, UpgradeStep } from '~~/shared/types/builder'

const schema = z.object({ title: z.string(), items: z.array(z.string()).optional() })

const define = (overrides: Partial<BlockConfig> = {}) => defineBlock({
  type: 'banner',
  purpose: 'A block for a test.',
  version: 1,
  kinds: ['section'],
  schema,
  ...overrides,
})

describe('defineBlock', () => {
  it('refuses a block that says nothing of what it looks like and when to use it', () => {
    expect(() => define({ purpose: '  ' })).toThrow(/purpose/)
  })

  it('fills in the defaults of everything a block may leave out', () => {
    const block = define()

    expect(block).toMatchObject({
      type: 'banner',
      purpose: 'A block for a test.',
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

  describe('an anchor, the working part of a page', () => {
    const anchor = (overrides: Partial<BlockConfig> = {}) => define({ schema: z.object({}), anchorOf: ['contact'], ...overrides })

    it('lives in its template alone, once', () => {
      expect(anchor()).toMatchObject({ anchorOf: ['contact'], templates: ['contact'], limits: { maxPerTemplate: 1 } })
    })

    it.each<[string, Partial<BlockConfig>, RegExp]>([
      ['templates of its own', { templates: ['home'] }, /no templates/],
      ['a count of its own', { limits: { maxPerTemplate: 2 } }, /maxPerTemplate/],
      ['a store feature, which would take it off the page', { feature: 'feedback' }, /store feature/],
      ['a place inside another block', { kinds: ['section', 'block'] }, /never a block/],
      ['a setting it cannot draw without', { schema }, /no settings/],
    ])('refuses %s', (_what, overrides, message) => {
      expect(() => anchor(overrides)).toThrow(message)
    })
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
    const base = { type: 'only', purpose: 'A block for a test.', version: 1, kinds: ['section'] as ['section'], schema: z.object({}) }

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
    const step: UpgradeStep[] = [{ do: 'drop', at: '/old' }]

    it('takes consecutive steps ending at the step to the current version', () => {
      expect(() => define({ version: 3, upgrade: { 1: step, 2: step } })).not.toThrow()
      expect(() => define({ version: 3, upgrade: { 2: step } })).not.toThrow()
    })

    it('refuses a gap, a step to nowhere and a step that stops short', () => {
      expect(() => define({ version: 4, upgrade: { 1: step, 3: step } })).toThrow(/consecutive/)
      expect(() => define({ version: 2, upgrade: { 2: step } })).toThrow(/consecutive versions below 2/)
      expect(() => define({ version: 3, upgrade: { 1: step } })).toThrow(/must end with 2/)
    })

    it.each([
      ['a kind of step there is not', { do: 'toString' }, /"toString" is no upgrade step/],
      ['a part in a place that is no slot', { do: 'part', slot: 'Not a slot', type: 'button@1', settings: {} }, /"Not a slot", which is no slot/],
      ['what the generator left for a person to say', { do: 'decide', at: '/old', between: ['/new'] }, /\/old is gone, and \/new is new/],
    ])('refuses %s', (_, wrong, message) => {
      expect(() => define({ version: 2, upgrade: { 1: [wrong as unknown as UpgradeStep] } })).toThrow(message)
    })

    describe('checked against the schema it makes', () => {
      const typed = z.object({
        duration: z.number().int().min(1).max(10).optional(),
        open: z.boolean().optional(),
        size: z.enum(['sm', 'lg']).optional(),
      })

      it('advises a `set` with the value in its own type when the block accepts it', () => {
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'decide', at: '/duration', was: 2, is: 4 } as unknown as UpgradeStep] } }))
          .toThrow('/duration left out was drawn 2, and is drawn 4 now: keep the look of the pages of before ({ "do": "set", "at": "/duration", "value": 2 })')
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'decide', at: '/open', was: false, is: true } as unknown as UpgradeStep] } }))
          .toThrow('/open left out was drawn false, and is drawn true now: keep the look of the pages of before ({ "do": "set", "at": "/open", "value": false })')
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'decide', at: '/size', was: 'sm', is: 'lg' } as unknown as UpgradeStep] } }))
          .toThrow('/size left out was drawn "sm", and is drawn "lg" now: keep the look of the pages of before ({ "do": "set", "at": "/size", "value": "sm" })')
      })

      it('warns instead of advising `set` with the old default when the block no longer accepts it', () => {
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'decide', at: '/size', was: 'md', is: 'lg' } as unknown as UpgradeStep] } }))
          .toThrow('/size left out was drawn "md", and is drawn "lg" now, and the block does not accept "md" at /size')
      })

      it('refuses a `set` step whose value the schema refuses', () => {
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'set', at: '/duration', value: '2' }] } }))
          .toThrow(/upgrade from version 1 makes settings the schema refuses \(duration: /)
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'set', at: '/open', value: 'false' }] } }))
          .toThrow(/upgrade from version 1 makes settings the schema refuses \(open: /)
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'set', at: '/size', value: 'md' }] } }))
          .toThrow(/upgrade from version 1 makes settings the schema refuses \(size: /)
      })

      it('holds a value of a `map` to its own setting, not to the ones a store saved beside it', () => {
        const products = z.object({ products: z.discriminatedUnion('mode', [
          z.object({ mode: z.literal('filter'), ordering: z.enum(['latest', 'price']) }),
          z.object({ mode: z.literal('picked') }),
        ]).optional(), size: z.enum(['sm', 'lg']).optional() })
        const renamed = (values: Record<string, string>) => () => define({ schema: products, version: 2, upgrade: { 1: [{ do: 'map', at: '/products/ordering', values }] } })
        expect(renamed({ newest: 'latest' })).not.toThrow()
        // No choice of `mode` takes it.
        expect(renamed({ newest: 'bogus' })).toThrow(/upgrade from version 1 makes settings the schema refuses \(products\.ordering: /)
        // With no setting at all it is what the block draws, and is held to all of it.
        expect(() => define({ schema: products, version: 2, upgrade: { 1: [{ do: 'set', at: '/products/ordering', value: 'latest' }] } }))
          .toThrow(/upgrade from version 1 makes settings the schema refuses \(products\.mode: /)
      })

      it('refuses a `map` step whose target value the schema refuses', () => {
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'map', at: '/size', values: { xs: 'tiny' } }] } }))
          .toThrow(/upgrade from version 1 makes settings the schema refuses \(size: /)
      })

      it('accepts `set` and `map` steps whose results parse with the schema', () => {
        expect(() => define({ schema: typed, version: 2, upgrade: { 1: [{ do: 'set', at: '/duration', value: 2 }, { do: 'set', at: '/open', value: false }, { do: 'map', at: '/size', values: { xs: 'sm', xl: null } }] } })).not.toThrow()
      })
    })
  })

  it.each([0, 8, 1.5])('refuses children.maxDepth %s: the document nests eight levels', (maxDepth) => {
    expect(() => define({ children: { allowed: [], maxDepth } })).toThrow(/maxDepth/)
  })

  describe('itemList', () => {
    const blocks = { children: { allowed: ['slide', 'badge'] } }

    it('names the one prop that gets every child, whatever its type', () => {
      expect(define({ ...blocks, itemList: 'elements' }).itemList).toBe('elements')
    })

    it('refuses a prop that is not a camelCase name, a setting, a list or a slot already', () => {
      expect(() => define({ ...blocks, itemList: 'Elements' })).toThrow(/camelCase/)
      expect(() => define({ ...blocks, itemList: 'items' })).toThrow(/a prop of the component already/)
      expect(() => define({ ...blocks, static: { elements: 'button' }, itemList: 'elements' })).toThrow(/a prop of the component already/)
    })

    it('refuses a block that also splits its children by type: childList would stay empty', () => {
      expect(() => define({ ...blocks, childList: { slide: 'slides' }, itemList: 'elements' })).toThrow(/childList/)
    })

    it('refuses a list of the children of a block that allows none', () => {
      expect(() => define({ itemList: 'elements' })).toThrow(/allows none/)
    })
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

  describe('editor.partSettings', () => {
    it('keeps the settings a static slot offers', () => {
      expect(define({ static: { image: 'image' }, editor: { partSettings: { image: ['image', 'decorative'] } } }).editor.partSettings)
        .toEqual({ image: ['image', 'decorative'] })
    })

    it.each([
      ['a slot that is not a static part', { missing: ['image'] }, /editor.partSettings names "missing", which is not a static slot/],
      ['an empty setting list', { image: [] }, /editor.partSettings.image must be a non-empty list of distinct settings/],
      ['a repeated setting name', { image: ['image', 'image'] }, /editor.partSettings.image must be a non-empty list of distinct settings/],
    ])('refuses %s', (_case, partSettings, message) => {
      expect(() => define({ static: { image: 'image' }, editor: { partSettings } })).toThrow(message)
    })
  })

  it('refuses an editor title that names no setting', () => {
    expect(() => define({ editor: { title: ['title', 'heading'] } })).toThrow(/editor.title names "heading"/)
    const schema = z.object({ cells: z.strictObject({ c1: z.string() }).optional() })
    expect(() => define({ schema, translatable: [], refs: {}, editor: { title: ['cells.c2'] } })).toThrow(/editor.title names "cells.c2"/)
    expect(define({ schema, translatable: [], refs: {}, editor: { title: ['cells.c1'] } }).editor.title).toEqual(['cells.c1'])
  })

  it('refuses a repeated preset id', () => {
    expect(() => define({ presets: [{ id: 'a' }, { id: 'a' }] })).toThrow(/preset ids/)
  })

  it('names the block in every refusal', () => {
    expect(() => define({ version: 0 })).toThrow(/^defineBlock\(banner\): /)
  })
})
