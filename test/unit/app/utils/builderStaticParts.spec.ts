import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { builderPresetNode } from '~/utils/builderLibrary'
import { builderOutline } from '~/utils/builderOutline'
import { upgradeNodeTranslations } from '~/utils/builderTranslation'
import { builderStaticSlot, canDuplicateNode, duplicateNode, upgradeOverlay } from '~/utils/builderWorkingCopy'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { upgradeIntoParts } from '~~/shared/builder/partUpgrades'
import { BUILDER_DEFAULT_PRESET } from '~~/shared/constants/builderEditor'
import type { BlockDefinition, BuilderNode } from '~~/shared/types/builder'
import type { BuilderWorkingCopy } from '~~/shared/types/builderEditor'

/** The editor's side of a section's static parts: made with it, copied with it, never moved or removed. */
const button = defineBlock({
  type: 'button',
  purpose: 'A block for a test.',
  version: 1,
  kinds: ['block'],
  schema: z.object({ label: z.string().optional() }),
  translatable: ['/label'],
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
const showcase = defineBlock({
  type: 'showcase',
  purpose: 'A block for a test.',
  version: 2,
  kinds: ['section'],
  schema: z.object({ heading: z.string().optional() }),
  translatable: ['/heading'],
  static: { primaryButton: 'button' },
  upgrade: { 1: upgradeIntoParts({ primaryButton: { type: 'button@1', settings: { label: '/ctaText' } } }) },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
const blocks = new Map<string, BlockDefinition>([button, showcase].map(block => [block.type, block]))

const page = (): BuilderWorkingCopy => ({
  draft: {
    sections: {
      s: { type: 'showcase@2', settings: { heading: 'Νέα' }, blocks: { 's-primaryButton': { type: 'button@1', settings: { label: 'Αγορά' } } }, blockOrder: ['s-primaryButton'] },
    },
    order: ['s'],
  },
  i18n: { en: { 's': { '/heading': 'New' }, 's-primaryButton': { '/label': 'Shop' } } },
})

describe('a static part in the editor', () => {
  it('is told apart from a section and from a block a merchant added', () => {
    expect(builderStaticSlot(page(), 's-primaryButton', blocks)).toBe('primaryButton')
    expect(builderStaticSlot(page(), 's', blocks)).toBeUndefined()
  })

  it('arrives with a new section, under the id derived from the section\'s', () => {
    const node = builderPresetNode(showcase, BUILDER_DEFAULT_PRESET, blocks, () => undefined, 'n', () => 'fresh')

    expect(node.blockOrder).toEqual(['n-primaryButton'])
    expect(node.blocks!['n-primaryButton']).toEqual({ type: 'button@1', settings: {} })
  })

  it('is copied with its section, under the copy\'s derived id, with its translations', () => {
    const { copy, nodeId } = duplicateNode(page(), 's', () => 'c', blocks)

    expect(nodeId).toBe('c')
    expect(copy.draft.sections.c!.blockOrder).toEqual(['c-primaryButton'])
    expect(copy.i18n.en!['c-primaryButton']).toEqual({ '/label': 'Shop' })
  })

  it('is never copied on its own', () => {
    expect(canDuplicateNode(page(), 's-primaryButton', blocks)).toBe(false)
    expect(canDuplicateNode(page(), 's', blocks)).toBe(true)
  })

  it('is listed in the outline by its slot', () => {
    const [section] = builderOutline('page:x', page().draft, blocks)

    expect(section!.slot).toBeUndefined()
    expect(section!.children.map(({ nodeId, slot }) => ({ nodeId, slot }))).toEqual([{ nodeId: 's-primaryButton', slot: 'primaryButton' }])
  })

  describe('in a store whose design does not draw it', () => {
    const drawnElsewhere = defineBlock({ ...showcase, editor: { designSettings: { webside: ['heading'], ekfyseosfyteias: ['heading', 'primaryButton'] } } })
    const designBlocks = new Map<string, BlockDefinition>([button, drawnElsewhere].map(block => [block.type, block]))
    const empty = (): BuilderWorkingCopy => {
      const copy = page()
      copy.draft.sections.s!.blocks!['s-primaryButton']!.settings = {}
      return copy
    }

    it('is left out of the outline while it holds nothing', () => {
      const [section] = builderOutline('page:x', empty().draft, designBlocks, 'webside')

      expect(section!.children).toEqual([])
    })

    it('stays while it holds a setting, to be cleared', () => {
      const [section] = builderOutline('page:x', page().draft, designBlocks, 'webside')

      expect(section!.children.map(({ slot }) => slot)).toEqual(['primaryButton'])
    })

    it('is listed in a design that draws it, and in a store with no design of its own', () => {
      expect(builderOutline('page:x', empty().draft, designBlocks, 'ekfyseosfyteias')[0]!.children.map(({ slot }) => slot)).toEqual(['primaryButton'])
      expect(builderOutline('page:x', empty().draft, designBlocks, null)[0]!.children.map(({ slot }) => slot)).toEqual(['primaryButton'])
    })
  })
})

describe('translations moved into a part', () => {
  const stored: BuilderNode = { type: 'showcase@1', settings: { heading: 'Νέα', ctaText: 'Αγορά' } }

  it('follow the setting from the section to its part', () => {
    expect(upgradeNodeTranslations(stored, 's', showcase, { '/heading': 'New', '/ctaText': 'Shop' }, blocks))
      .toEqual({ 's': { '/heading': 'New' }, 's-primaryButton': { '/label': 'Shop' } })
  })

  it('leave out a part whose text only repeats the draft\'s', () => {
    expect(upgradeNodeTranslations(stored, 's', showcase, { '/ctaText': 'Αγορά' }, blocks)).toEqual({})
  })

  it('follow the part\'s own upgrade, read at its block\'s current version', () => {
    const renamed = defineBlock({
      type: 'button',
      purpose: 'A block for a test.',
      version: 2,
      kinds: ['block'],
      schema: z.object({ text: z.string().optional() }),
      translatable: ['/text'],
      upgrade: { 1: body => ({ ...body, settings: { text: body.settings.label } }) },
      presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
    })
    const current = new Map<string, BlockDefinition>([renamed, showcase].map(block => [block.type, block]))

    expect(upgradeNodeTranslations(stored, 's', showcase, { '/heading': 'New', '/ctaText': 'Shop' }, current))
      .toEqual({ 's': { '/heading': 'New' }, 's-primaryButton': { '/text': 'Shop' } })
    // A text that only repeats the draft's is left out, which needs the draft read at /text too.
    expect(upgradeNodeTranslations(stored, 's', showcase, { '/ctaText': 'Αγορά' }, current)).toEqual({})
  })

  it('move the same way in a stored overlay', () => {
    const draft = { sections: { s: stored }, order: ['s'] }

    expect(upgradeOverlay(draft, { en: { s: { '/heading': 'New', '/ctaText': 'Shop' } } }, blocks))
      .toEqual({ en: { 's': { '/heading': 'New' }, 's-primaryButton': { '/label': 'Shop' } } })
  })
})
