import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { buildBlockCatalogue } from '~~/server/utils/builderCatalogue'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { parseDocument } from '~~/shared/builder/document'
import { runUpgradeSteps } from '~~/shared/builder/upgradeSteps'
import { sectionProps } from '~~/shared/builder/props'
import { staticChildId, staticSlotOf } from '~~/shared/builder/staticParts'
import { upgradeNode } from '~~/shared/builder/upgrade'
import type { BlockDefinition, BuilderNode, BuilderNodeBody, UpgradeStep } from '~~/shared/types/builder'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * A section's static parts (`BlockConfig.static`): fixed children by slot,
 * under the id derived from the section's, that a merchant may hide but not
 * remove, and that the section's component receives by slot.
 */
const button = defineBlock({ type: 'button', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({ label: z.string().optional() }), translatable: ['/label'] })
const card = defineBlock({ type: 'card', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({ text: z.string() }) })
const showcase = defineBlock({
  type: 'showcase',
  purpose: 'A block for a test.',
  version: 2,
  kinds: ['section'],
  schema: z.object({ heading: z.string().optional() }),
  children: { allowed: ['card'] },
  childList: { card: 'cards' },
  static: { primaryButton: 'button' },
  upgrade: { 1: [{ do: 'part', slot: 'primaryButton', type: 'button@1', settings: { label: '/ctaText' } }] },
})
/** The step that makes one part of a node's settings. */
const making = (part: Omit<Extract<UpgradeStep, { do: 'part' }>, 'do'>) => (body: BuilderNodeBody, id: string) => runUpgradeSteps(body, [{ do: 'part', ...part }], id)
const registry = new Map<string, BlockDefinition>([button, card, showcase].map(block => [block.type, block]))

const withPart = (part: Partial<BuilderNode> = {}, children: Record<string, BuilderNode> = {}): BuilderNode => ({
  type: 'showcase@2',
  settings: { heading: 'Νέα' },
  blocks: { 's-primaryButton': { type: 'button@1', settings: { label: 'Αγορά' }, ...part }, ...children },
  blockOrder: ['s-primaryButton', ...Object.keys(children)],
})

describe('a static part', () => {
  // The same vector is in Django's tests (`static_child_id`): both sides must derive one id.
  it('is named by a hash of a parent id too long to add the slot to, and still fits a node id', () => {
    const parentId = `hero_showcase_${'x'.repeat(46)}`

    expect(staticChildId(parentId, 'secondaryButton')).toBe('da37972c3984141c_secondaryButton')
    expect(staticChildId('0f8fad5b-d9cb-469f-a165-70867728950e', 'a'.repeat(27))).toHaveLength(64)
    expect(staticSlotOf(showcase, parentId, staticChildId(parentId, 'primaryButton'))).toBe('primaryButton')
  })

  it('never shares an id with the part of a parent whose id is a hash\'s 16 digits', () => {
    const parentId = `hero_showcase_${'x'.repeat(46)}`

    expect(staticChildId(parentId, 'primaryButton')).not.toBe(staticChildId('da37972c3984141c', 'primaryButton'))
    expect(staticChildId(parentId, 'primaryButton')).not.toContain('-')
  })

  it('is named by its parent\'s id and its slot', () => {
    expect(staticChildId('s', 'primaryButton')).toBe('s-primaryButton')
    expect(staticSlotOf(showcase, 's', 's-primaryButton')).toBe('primaryButton')
    expect(staticSlotOf(showcase, 's', 'other-primaryButton')).toBeUndefined()
    expect(staticSlotOf(showcase, 's', 'c1')).toBeUndefined()
  })

  it('reaches its section as the prop of its slot, never in a list', () => {
    const node = withPart({}, { c1: { type: 'card@1', settings: { text: 'x' } } })

    expect(sectionProps(node, 's', registry)).toEqual({ heading: 'Νέα', cards: [{ text: 'x', nodeId: 'c1' }], primaryButton: { label: 'Αγορά', nodeId: 's-primaryButton' } })
  })

  it('is left out of the props while it is hidden', () => {
    expect(sectionProps(withPart({ disabled: true }), 's', registry)).toEqual({ heading: 'Νέα' })
  })

  it('is parsed in its slot although its parent allows no such child, and only of its slot\'s block', () => {
    const skipped: string[] = []
    const parse = (node: BuilderNode) => parseDocument({ sections: { s: node }, order: ['s'] }, 'page', registry, {
      featureOn: () => true,
      onSkip: ({ path, reason }) => skipped.push(`${path} ${reason}`),
    })

    expect(parse(withPart()).sections.s!.blockOrder).toEqual(['s-primaryButton'])
    expect(skipped).toEqual([])

    parse({ ...withPart(), blocks: { 's-primaryButton': { type: 'card@1', settings: { text: 'x' } } } })
    parse({ ...withPart(), blocks: { x: { type: 'button@1', settings: {} } }, blockOrder: ['x'] })
    expect(skipped).toEqual(['s/s-primaryButton not_allowed', 's/x not_allowed'])
  })

  it('is made by the upgrade that moves its settings out of the section', () => {
    const node: BuilderNode = { type: 'showcase@1', settings: { heading: 'Νέα', ctaText: 'Αγορά' } }

    expect(upgradeNode(node, showcase, 's')).toEqual(withPart())
  })

  it('is made from a setting inside an object setting, which keeps its other keys', () => {
    const step = making({ slot: 'promptButton', type: 'button@1', settings: { label: '/prompt/ctaText', to: '/prompt/ctaLink' } })
    const body = { settings: { heading: 'Νέα', prompt: { title: 'Δεν το βρήκες;', ctaText: 'Γράψε μας', ctaLink: 'https://example.com' } } }

    expect(step(body, 's')).toEqual({
      settings: { heading: 'Νέα', prompt: { title: 'Δεν το βρήκες;' } },
      blocks: { 's-promptButton': { type: 'button@1', settings: { label: 'Γράψε μας', to: 'https://example.com' } } },
      blockOrder: ['s-promptButton'],
    })
  })

  describe('shownBy', () => {
    const step = making({ slot: 'search', type: 'search@1', settings: { placeholder: '/searchPlaceholder' }, shownBy: '/showSearch' })

    it('makes an enabled part and drops the toggle when the setting is true', () => {
      expect(step({ settings: { heading: 'Νέα', showSearch: true, searchPlaceholder: 'Αναζήτηση' } }, 's')).toStrictEqual({
        settings: { heading: 'Νέα' },
        blocks: { 's-search': { type: 'search@1', settings: { placeholder: 'Αναζήτηση' } } },
        blockOrder: ['s-search'],
      })
    })

    it('makes a disabled part and drops the toggle when the setting is false', () => {
      expect(step({ settings: { heading: 'Νέα', showSearch: false, searchPlaceholder: 'Αναζήτηση' } }, 's')).toStrictEqual({
        settings: { heading: 'Νέα' },
        blocks: { 's-search': { type: 'search@1', settings: { placeholder: 'Αναζήτηση' }, disabled: true } },
        blockOrder: ['s-search'],
      })
    })

    it('makes a disabled part when the setting is absent', () => {
      expect(step({ settings: { heading: 'Νέα' } }, 's')).toStrictEqual({
        settings: { heading: 'Νέα' },
        blocks: { 's-search': { type: 'search@1', settings: {}, disabled: true } },
        blockOrder: ['s-search'],
      })
    })

    it('drops a nested shownBy key while keeping its sibling keys', () => {
      const nested = making({ slot: 'search', type: 'search@1', settings: {}, shownBy: '/bar/show' })

      expect(nested({ settings: { bar: { show: true, title: 'Αναζήτηση' } } }, 's')).toStrictEqual({
        settings: { bar: { title: 'Αναζήτηση' } },
        blocks: { 's-search': { type: 'search@1', settings: {} } },
        blockOrder: ['s-search'],
      })
    })
  })
})

describe('defineBlock\'s static parts', () => {
  const declare = (slot: string) => () => defineBlock({ type: 'x', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({ heading: z.string() }), childList: {}, static: { [slot]: 'button' } })

  it.each(['Primary', 'primary-button', 'a'.repeat(28)])('refuse a slot no id can be derived from: %s', (slot) => {
    expect(declare(slot)).toThrow(/static slot/)
  })

  it('refuses a slot that is a setting of the block already', () => {
    expect(declare('heading')).toThrow(/prop of the component already/)
  })
})

describe('the catalogue\'s static parts', () => {
  it('states them by slot', () => {
    const catalogue = buildBlockCatalogue([button, card, showcase])

    expect(catalogue.blocks.find(({ type }) => type === 'showcase')!.static).toEqual({ primaryButton: 'button' })
    expect(catalogue.blocks.find(({ type }) => type === 'button')).not.toHaveProperty('static')
  })

  it('refuses a part of a block it does not define', () => {
    expect(() => buildBlockCatalogue([card, showcase])).toThrow(/static part "primaryButton"/)
  })

  it('refuses a part with parts of its own, which could nest without end', () => {
    const panel = defineBlock({ type: 'button', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({}), static: { inner: 'card' } })

    expect(() => buildBlockCatalogue([panel, card, showcase])).toThrow(/has static parts of its own/)
  })

  it('refuses a block whose schema declares a nodeId setting, which sectionProps reserves', () => {
    const colliding = defineBlock({ type: 'button', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({ nodeId: z.string().optional() }) })

    expect(() => buildBlockCatalogue([colliding, card, showcase])).toThrow(/has a "nodeId" setting/)
  })

  it('refuses a nodeId setting on any block, not only on one used as a part', () => {
    const lone = defineBlock({ type: 'lone', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({ nodeId: z.string().optional() }) })

    expect(() => buildBlockCatalogue([lone])).toThrow(/lone has a "nodeId" setting/)
  })

  it('refuses more parts than the block holds', () => {
    const crowded = defineBlock({ type: 'crowded', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({}), limits: { maxBlocks: 1 }, static: { a: 'button', b: 'button' } })

    expect(() => buildBlockCatalogue([button, crowded])).toThrow(/more static parts than its maxBlocks/)
  })

  // A section made from its preset holds the preset's blocks and its parts, which no save checks first.
  describe('a preset', () => {
    const section = (maxBlocks: number) => defineBlock({
      type: 'section',
      purpose: 'A block for a test.',
      version: 1,
      kinds: ['section'],
      schema: z.object({}),
      limits: { maxBlocks },
      children: { allowed: ['card'] },
      static: { primaryButton: 'button' },
      presets: [{ id: 'default', blocks: [{ type: 'card' }, { type: 'card' }] }],
    })

    it('is refused when its blocks and the parts outgrow what the block holds', () => {
      expect(() => buildBlockCatalogue([button, card, section(2)])).toThrow(/preset "default" makes 3 children with its static parts, more than its maxBlocks of 2/)
    })

    it('is kept when they fit', () => {
      expect(buildBlockCatalogue([button, card, section(3)]).blocks.map(({ type }) => type)).toContain('section')
    })

    it('is held to its own block\'s limit for a child it makes, whose own preset makes its children', () => {
      const crowdedCard = defineBlock({
        type: 'card',
        purpose: 'A block for a test.',
        version: 1,
        kinds: ['block'],
        schema: z.object({}),
        limits: { maxBlocks: 1 },
        children: { allowed: ['button'] },
        static: { primaryButton: 'button' },
        presets: [{ id: 'default', blocks: [{ type: 'button' }] }],
      })

      expect(() => buildBlockCatalogue([button, crowdedCard, section(3)])).toThrow(/card's preset "default" makes 2 children/)
    })
  })

  it('leaves every block of the build within its limits', () => {
    expect(() => buildBlockCatalogue(realBlocks)).not.toThrow()
  })
})
