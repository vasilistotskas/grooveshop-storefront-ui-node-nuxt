import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderField } from '~~/shared/builder/fields'
import { BUILDER_DOCUMENT_NODE_ID } from '~~/shared/constants/builder'
import { builderEditorBlocks } from '~/utils/builderEditorBlocks'
import {
  applyBuilderAssistantChanges,
  builderAssistantAsks,
  builderAssistantCapabilities,
  builderAssistantChangedNodes,
  builderAssistantChanges,
  builderAssistantChangesWithin,
  builderAssistantDisplay,
  builderAssistantRenewalDate,
  builderAssistantSliceDisplay,
  builderAssistantSnapshot,
} from '~/utils/builderAssistant'
import { builderDocumentNodes, setNodeSetting } from '~/utils/builderWorkingCopy'
import type { BuilderNode } from '~~/shared/types/builder'
import type { BuilderWorkingCopy } from '~~/shared/types/builderEditor'

const block = (type: string) => {
  const definition = builderEditorBlocks.get(type)
  if (!definition) throw new Error(`${type} is not a block of this build`)
  return definition
}

describe('what the assistant can be asked, read off the block', () => {
  it('offers text, image, link and order asks as the block\'s settings allow', () => {
    expect(builderAssistantCapabilities(block('hero_banner'))).toEqual(expect.arrayContaining(['text', 'media', 'links']))
    expect(builderAssistantAsks(block('hero_banner')).map(ask => ask.key)).toEqual(expect.arrayContaining(['shorter', 'warmer', 'ideas', 'chooseImage', 'altText', 'link']))
  })

  it('asks for ideas in the mode of ideas, and for the rest in the mode of change', () => {
    const asks = builderAssistantAsks(block('hero_banner'))

    expect(asks.find(ask => ask.key === 'ideas')?.mode).toBe('ideas')
    expect(asks.filter(ask => ask.key !== 'ideas').every(ask => ask.mode === 'change')).toBe(true)
  })

  it('offers no text ask where no setting the design draws is translatable (webside\'s hero carousel)', () => {
    const capabilities = builderAssistantCapabilities(block('hero_carousel'), 'webside')

    expect(capabilities).not.toContain('text')
    expect(capabilities).toContain('media')
    expect(capabilities).toContain('links')
    expect(capabilities).toContain('order')
  })

  it('offers image asks only where a setting holds images', () => {
    expect(builderAssistantCapabilities(block('faq'))).not.toContain('media')
  })

  it('leaves out what a design does not draw, whatever the design is called', () => {
    const banner = defineBlock({
      type: 'banner',
      version: 1,
      kinds: ['section'],
      schema: z.object({ title: builderField.text(80).optional(), picture: builderField.ref('media', { onMissing: 'empty' }).optional() }),
      translatable: ['/title'],
      editor: { designSettings: { pictureOnly: ['picture'] } },
    })

    expect(builderAssistantCapabilities(banner)).toEqual(['text', 'media'])
    expect(builderAssistantCapabilities(banner, 'pictureOnly')).toEqual(['media'])
  })
})

const node = (type: string, settings: Record<string, unknown>, children?: Record<string, BuilderNode>): BuilderNode => ({
  type,
  settings,
  ...(children && { blocks: children, blockOrder: Object.keys(children) }),
})

/** A page: a hero with a title and a link, a list of two items, and a footer note, with an English overlay. */
const page = (): BuilderWorkingCopy => ({
  draft: {
    settings: { seoTitle: 'Αρχική' },
    sections: {
      hero: node('hero_banner@2', { heading: 'Μεγάλος τίτλος', ctaText: 'Δείτε' }),
      list: node('faq@1', { heading: 'Ερωτήσεις' }, {
        q1: node('faq_item@1', { question: 'Α;' }),
        q2: node('faq_item@1', { question: 'Β;' }),
      }),
      note: node('rich_text@1', { body: 'Σημείωση' }),
    },
    order: ['hero', 'list', 'note'],
  },
  i18n: {
    en: {
      hero: { '/heading': 'Big title', '/ctaText': 'See' },
      [BUILDER_DOCUMENT_NODE_ID]: { '/seoTitle': 'Home' },
    },
  },
})

describe('the changes between the person\'s copy and the assistant\'s', () => {
  it('is nothing for the same copy, however its keys are ordered', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.draft.sections.hero!.settings = { ctaText: 'Δείτε', heading: 'Μεγάλος τίτλος' }

    expect(builderAssistantChanges(current, proposed)).toEqual([])
  })

  it('names a rewritten setting with its text in every language', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.draft.sections.hero!.settings.heading = 'Τίτλος'
    proposed.i18n.en!.hero!['/heading'] = 'Title'

    expect(builderAssistantChanges(current, proposed)).toEqual([
      {
        kind: 'setting',
        id: 'setting:hero:heading',
        nodeId: 'hero',
        name: 'heading',
        translatable: true,
        before: 'Μεγάλος τίτλος',
        after: 'Τίτλος',
        translations: [{ locale: 'en', before: { '/heading': 'Big title' }, after: { '/heading': 'Title' } }],
      },
    ])
  })

  it('gives a setting that is not translatable one value and no languages, and a translatable one every language', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.draft.sections.hero!.settings.heading = 'Τίτλος'
    proposed.i18n.en!.hero!['/heading'] = 'Title'
    proposed.draft.sections.hero!.settings.overlayOpacity = 40
    // An overlay entry the block does not write per language is no translation.
    proposed.i18n.en!.hero!['/overlayOpacity'] = 40

    const changes = builderAssistantChanges(current, proposed)

    expect(changes.map(change => change.kind === 'setting' && [change.name, change.translatable, change.translations.map(({ locale }) => locale)])).toEqual([
      ['heading', true, ['en']],
      ['overlayOpacity', false, []],
    ])
  })

  it('names a translation the draft text does not change, and a setting the document itself holds', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.i18n.en!.hero!['/ctaText'] = 'Look'
    proposed.draft.settings = { seoTitle: 'Νέα' }

    const changes = builderAssistantChanges(current, proposed, { documentTranslatable: ['/seoTitle'] })

    expect(changes.map(change => change.id)).toEqual(['setting:@document:seoTitle', 'setting:hero:ctaText'])
    expect(changes[1]).toMatchObject({ before: 'Δείτε', after: 'Δείτε', translations: [{ locale: 'en', after: { '/ctaText': 'Look' } }] })
  })

  it('counts a setting the assistant emptied as removed, and an empty one as the same as none', () => {
    const current = page()
    const proposed = structuredClone(current)
    delete proposed.draft.sections.hero!.settings.ctaText
    proposed.draft.sections.note!.settings.title = ''

    expect(builderAssistantChanges(current, proposed).map(change => change.id)).toEqual(['setting:hero:ctaText'])
  })

  it('names the nodes added, removed, hidden, and the order of the ones both copies list', () => {
    const current = page()
    const proposed = structuredClone(current)
    delete proposed.draft.sections.list!.blocks!.q1
    proposed.draft.sections.list!.blockOrder = ['q2', 'q3']
    proposed.draft.sections.list!.blocks!.q3 = node('faq_item@1', { question: 'Γ;' })
    proposed.draft.sections.note!.disabled = true
    proposed.draft.order = ['note', 'hero', 'list']

    const changes = builderAssistantChanges(current, proposed)

    expect(changes).toEqual(expect.arrayContaining([
      { kind: 'added', id: 'added:q3', nodeId: 'q3', parentId: 'list', index: 1 },
      { kind: 'removed', id: 'removed:q1', nodeId: 'q1' },
      { kind: 'visibility', id: 'visibility:note', nodeId: 'note', hidden: true },
      { kind: 'order', id: 'order:@document', parentId: undefined, before: ['hero', 'list', 'note'], after: ['note', 'hero', 'list'] },
    ]))
  })

  it('treats a node moved under another parent as removed and added', () => {
    const current = page()
    const proposed = structuredClone(current)
    const moved = proposed.draft.sections.list!.blocks!.q2!
    delete proposed.draft.sections.list!.blocks!.q2
    proposed.draft.sections.list!.blockOrder = ['q1']
    proposed.draft.sections.note!.blocks = { q2: moved }
    proposed.draft.sections.note!.blockOrder = ['q2']

    expect(builderAssistantChanges(current, proposed).map(change => change.id)).toEqual(['removed:q2', 'added:q2'])
  })

  it('lists the nodes the changes touch, for the preview to outline', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.draft.sections.hero!.settings.heading = 'Τίτλος'
    proposed.draft.sections.note!.disabled = true

    expect(builderAssistantChangedNodes(builderAssistantChanges(current, proposed))).toEqual(['hero', 'note'])
  })
})

describe('keeping what the assistant changed', () => {
  const proposal = (): BuilderWorkingCopy => {
    const copy = structuredClone(page())
    copy.draft.sections.hero!.settings.heading = 'Τίτλος'
    copy.i18n.en!.hero!['/heading'] = 'Title'
    copy.draft.sections.note!.settings.body = 'Νέα σημείωση'
    return copy
  }

  it('applies the kept changes to the copy the person holds now, so an edit elsewhere stays', () => {
    const base = page()
    const proposed = proposal()
    const edited = setNodeSetting(base, 'list', 'heading', 'Συχνές ερωτήσεις')
    const changes = builderAssistantChanges(base, proposed).filter(change => change.id === 'setting:hero:heading')

    const kept = applyBuilderAssistantChanges(edited, proposed, changes)

    expect(kept.draft.sections.hero!.settings.heading).toBe('Τίτλος')
    expect(kept.i18n.en!.hero!['/heading']).toBe('Title')
    expect(kept.draft.sections.list!.settings.heading).toBe('Συχνές ερωτήσεις')
    expect(kept.draft.sections.note!.settings.body).toBe('Σημείωση')
  })

  it('applies every change when none is left out, and leaves its argument alone', () => {
    const base = page()
    const proposed = proposal()
    const frozen = JSON.stringify(base)

    const kept = applyBuilderAssistantChanges(base, proposed, builderAssistantChanges(base, proposed))

    expect(kept).toEqual(proposed)
    expect(JSON.stringify(base)).toBe(frozen)
  })

  it('writes a document setting, and takes out a text the assistant cleared in a language', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.settings = { seoTitle: 'Νέα' }
    delete proposed.i18n.en!.hero!['/ctaText']

    const kept = applyBuilderAssistantChanges(base, proposed, builderAssistantChanges(base, proposed))

    expect(kept.draft.settings).toEqual({ seoTitle: 'Νέα' })
    expect(kept.i18n.en!.hero).toEqual({ '/heading': 'Big title' })
  })

  it('removes, adds (with the node\'s translations) and reorders', () => {
    const base = page()
    const proposed = structuredClone(base)
    delete proposed.draft.sections.list!.blocks!.q1
    proposed.draft.sections.list!.blocks!.q3 = node('faq_item@1', { question: 'Γ;' })
    proposed.draft.sections.list!.blockOrder = ['q3', 'q2']
    proposed.i18n.en!.q3 = { '/question': 'C?' }
    proposed.draft.order = ['note', 'hero', 'list']

    const kept = applyBuilderAssistantChanges(base, proposed, builderAssistantChanges(base, proposed))

    expect(kept.draft.sections.list!.blockOrder).toEqual(['q3', 'q2'])
    expect(Object.keys(kept.draft.sections.list!.blocks!)).toEqual(['q2', 'q3'])
    expect(kept.i18n.en!.q3).toEqual({ '/question': 'C?' })
    expect(kept.draft.order).toEqual(['note', 'hero', 'list'])
  })

  it('orders the nodes as proposed and keeps one the person added meanwhile after the one it followed', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.order = ['note', 'hero', 'list']
    const changes = builderAssistantChanges(base, proposed)
    const edited = structuredClone(base)
    edited.draft.sections.extra = node('rich_text@1', { body: 'Δική μου' })
    edited.draft.order = [...edited.draft.order, 'extra']

    expect(applyBuilderAssistantChanges(edited, proposed, changes).draft.order).toEqual(['note', 'extra', 'hero', 'list'])
  })
})

describe('keeping additions and orders', () => {
  const withNewSection = (): BuilderWorkingCopy => {
    const copy = structuredClone(page())
    copy.draft.sections.extra = node('faq@1', { heading: 'Νέο' }, { c1: node('faq_item@1', { question: 'Νέα;' }) })
    copy.draft.order = ['hero', 'list', 'note', 'extra']
    copy.i18n.en = { ...copy.i18n.en, c1: { '/question': 'New?' } }
    return copy
  }

  it('puts a new section with a new child in once, whichever of the two is applied first', () => {
    const base = page()
    const proposed = withNewSection()
    const changes = builderAssistantChanges(base, proposed)

    for (const ordered of [changes, [...changes].reverse()]) {
      const kept = applyBuilderAssistantChanges(base, proposed, ordered)

      expect(kept.draft.sections.extra!.blockOrder).toEqual(['c1'])
      expect(Object.keys(kept.draft.sections.extra!.blocks!)).toEqual(['c1'])
      expect(kept.i18n.en!.c1).toEqual({ '/question': 'New?' })
    }
  })

  it('does not bring back a child of a new section the person did not keep', () => {
    const base = page()
    const proposed = withNewSection()
    const changes = builderAssistantChanges(base, proposed).filter(change => change.id !== 'added:c1')

    const kept = applyBuilderAssistantChanges(base, proposed, changes)

    expect(kept.draft.sections.extra!.blockOrder).toBeUndefined()
    expect(kept.i18n.en).not.toHaveProperty('c1')
  })

  describe('a node moved into a new section', () => {
    const moved = () => {
      const base = page()
      const proposed = structuredClone(base)
      const q1 = proposed.draft.sections.list!.blocks!.q1!
      delete proposed.draft.sections.list!.blocks!.q1
      proposed.draft.sections.list!.blockOrder = ['q2']
      proposed.draft.sections.extra = node('faq@1', { heading: 'Νέο' }, { q1 })
      proposed.draft.order = ['hero', 'list', 'note', 'extra']
      return { base, proposed, changes: builderAssistantChanges(base, proposed) }
    }
    /** How many parents hold `id`: a node must have one. */
    const holders = (copy: BuilderWorkingCopy, id: string) => builderDocumentNodes(copy.draft).filter(entry => entry.node.blockOrder?.includes(id)).length

    it('moves with its removal kept: it is in the new section and no longer in the old one', () => {
      const { base, proposed, changes } = moved()

      const kept = applyBuilderAssistantChanges(base, proposed, changes)

      expect(kept.draft.sections.extra!.blockOrder).toEqual(['q1'])
      expect(kept.draft.sections.list!.blockOrder).toEqual(['q2'])
      expect(holders(kept, 'q1')).toBe(1)
    })

    it('stays where it is when only the new section is kept', () => {
      const { base, proposed, changes } = moved()

      const kept = applyBuilderAssistantChanges(base, proposed, changes.filter(change => change.id === 'added:extra'))

      expect(kept.draft.sections.extra!.blockOrder).toBeUndefined()
      expect(kept.draft.sections.list!.blockOrder).toEqual(['q1', 'q2'])
      expect(holders(kept, 'q1')).toBe(1)
    })

    it('stays where it is when its new place is kept and its removal is not', () => {
      const { base, proposed, changes } = moved()

      const kept = applyBuilderAssistantChanges(base, proposed, changes.filter(change => change.id !== 'removed:q1'))

      expect(kept.draft.sections.extra!.blockOrder).toBeUndefined()
      expect(holders(kept, 'q1')).toBe(1)
    })
  })

  it('keeps a kept addition at its proposed place when the order changes too', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.sections.list!.blocks = { q2: proposed.draft.sections.list!.blocks!.q2!, x: node('faq_item@1', { question: 'Χ;' }), q1: proposed.draft.sections.list!.blocks!.q1! }
    proposed.draft.sections.list!.blockOrder = ['q2', 'x', 'q1']
    const changes = builderAssistantChanges(base, proposed)

    expect(applyBuilderAssistantChanges(base, proposed, changes).draft.sections.list!.blockOrder).toEqual(['q2', 'x', 'q1'])
    // Rejecting the addition leaves the reorder alone.
    expect(applyBuilderAssistantChanges(base, proposed, changes.filter(change => change.kind !== 'added')).draft.sections.list!.blockOrder).toEqual(['q2', 'q1'])
  })

  it('leaves a node the person added meanwhile after the one it followed', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.sections.list!.blockOrder = ['q2', 'q1']
    const changes = builderAssistantChanges(base, proposed)
    const edited = structuredClone(base)
    edited.draft.sections.list!.blocks!.mine = node('faq_item@1', { question: 'Δική μου;' })
    edited.draft.sections.list!.blockOrder = ['q1', 'mine', 'q2']

    expect(applyBuilderAssistantChanges(edited, proposed, changes).draft.sections.list!.blockOrder).toEqual(['q2', 'q1', 'mine'])
  })
})

describe('what an ask about one node may change', () => {
  it('offers the changes inside the node and below it, a new block of it included, and none outside it', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.sections.list!.settings.heading = 'Νέα'
    proposed.draft.sections.list!.blocks!.q1!.settings.question = 'Άλλη;'
    proposed.draft.sections.list!.blocks!.q3 = node('faq_item@1', { question: 'Γ;' })
    proposed.draft.sections.list!.blockOrder = ['q1', 'q2', 'q3']
    proposed.draft.sections.note!.settings.body = 'Αλλού'
    proposed.draft.settings = { seoTitle: 'Νέα' }
    proposed.draft.order = ['note', 'hero', 'list']
    const changes = builderAssistantChanges(base, proposed, { documentTranslatable: ['/seoTitle'] })

    expect(builderAssistantChangesWithin(changes, base, proposed, 'list').map(change => change.id)).toEqual(['setting:list:heading', 'setting:q1:question', 'added:q3'])
    expect(builderAssistantChangesWithin(changes, base, proposed, null)).toHaveLength(changes.length)
  })
})

describe('whether a result is out of date', () => {
  it('follows the node asked about, with its translations and everything below it', () => {
    const base = page()
    const snapshot = builderAssistantSnapshot(base, 'list')

    expect(builderAssistantSnapshot(setNodeSetting(base, 'hero', 'heading', 'Άλλος'), 'list')).toBe(snapshot)
    expect(builderAssistantSnapshot(setNodeSetting(base, 'list', 'heading', 'Άλλος'), 'list')).not.toBe(snapshot)
    const child = structuredClone(base)
    child.draft.sections.list!.blocks!.q1!.settings.question = 'Άλλη;'
    expect(builderAssistantSnapshot(child, 'list')).not.toBe(snapshot)
    const overlay = structuredClone(base)
    overlay.i18n.en!.hero = { '/heading': 'Other' }
    expect(builderAssistantSnapshot(overlay, 'hero')).not.toBe(builderAssistantSnapshot(base, 'hero'))
    expect(builderAssistantSnapshot(overlay, 'list')).toBe(snapshot)
  })

  it('follows the whole document when no node was asked about', () => {
    const base = page()

    expect(builderAssistantSnapshot(setNodeSetting(base, 'hero', 'heading', 'Άλλος'), null)).not.toBe(builderAssistantSnapshot(base, null))
    expect(builderAssistantSnapshot(structuredClone(base), null)).toBe(builderAssistantSnapshot(base, null))
  })
})

describe('what the review prints', () => {
  it('prints a text as it is, a list of texts joined, anything else as JSON, and nothing for no value', () => {
    expect(builderAssistantDisplay('Γεια')).toBe('Γεια')
    expect(builderAssistantDisplay(['a', 'b'])).toBe('a, b')
    expect(builderAssistantDisplay({ href: '/products' })).toBe('{"href":"/products"}')
    expect(builderAssistantDisplay('')).toBeUndefined()
    expect(builderAssistantDisplay(undefined)).toBeUndefined()
    expect(builderAssistantDisplay('x'.repeat(500))).toHaveLength(161)
  })

  it('prints a language\'s slice as the text at the setting\'s own pointer, else the whole slice', () => {
    expect(builderAssistantSliceDisplay({ '/heading': 'Title' }, 'heading')).toBe('Title')
    expect(builderAssistantSliceDisplay({ '/items/0': 'a', '/items/1': 'b' }, 'items')).toBe('{"/items/0":"a","/items/1":"b"}')
    expect(builderAssistantSliceDisplay({}, 'heading')).toBeUndefined()
  })

  it('prints the day a budget renews as Django wrote it, whatever offset it carries', () => {
    expect(builderAssistantRenewalDate('2026-12-01T00:00:00+02:00', 'en')).toBe('December 1')
    expect(builderAssistantRenewalDate('2026-12-01T00:00:00+02:00', 'el')).toBe('1 Δεκεμβρίου')
    expect(builderAssistantRenewalDate('2026-12-01T00:00:00-05:00', 'en')).toBe('December 1')
  })
})
