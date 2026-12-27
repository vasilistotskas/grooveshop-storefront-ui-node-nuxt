import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderField } from '~~/shared/builder/fields'
import { parseDocument } from '~~/shared/builder/document'
import { BUILDER_DOCUMENT_NODE_ID } from '~~/shared/constants/builder'
import { staticChildId } from '~~/shared/builder/staticParts'
import { builderEditorBlocks } from '~/utils/builderEditorBlocks'
import {
  applyBuilderAssistantChanges,
  builderAssistantAsks,
  builderAssistantCapabilities,
  builderAssistantChangedNodes,
  builderAssistantChanges,
  builderAssistantChangesWithin,
  builderAssistantDisplay,
  builderAssistantNeeds,
  builderAssistantRenewalDate,
  builderAssistantSliceDisplay,
  builderAssistantSnapshot,
  builderAssistantWithDependents,
} from '~/utils/builderAssistant'
import { builderDocumentNodes, insertNode, removeNode, setNodeSetting } from '~/utils/builderWorkingCopy'
import type { BlockDefinition, BuilderNode } from '~~/shared/types/builder'
import type { BuilderAssistantChange } from '~/utils/builderAssistant'
import type { BuilderWorkingCopy } from '~~/shared/types/builderEditor'

const block = (type: string) => {
  const definition = builderEditorBlocks.get(type)
  if (!definition) throw new Error(`${type} is not a block of this build`)
  return definition
}

describe('what the assistant can be asked, read off the block', () => {
  it('offers text, image, link and order asks as the block\'s settings allow', () => {
    expect(builderAssistantCapabilities(block('media_text'))).toEqual(['text', 'order'])
    expect(builderAssistantAsks(block('media_text')).map(ask => ask.key)).toEqual(['shorter', 'warmer', 'ideas', 'reorder'])
    expect(builderAssistantCapabilities(block('image'))).toEqual(['media', 'links'])
    expect(builderAssistantAsks(block('image')).map(ask => ask.key)).toEqual(['chooseImage', 'altText', 'link'])
    expect(builderAssistantCapabilities(block('image'), undefined, { parent: block('media_text'), slot: 'image' })).toEqual(['media'])
  })

  it('asks for ideas in the mode of ideas, and for the rest in the mode of change', () => {
    const asks = builderAssistantAsks(block('hero_banner'))

    expect(asks.find(ask => ask.key === 'ideas')?.mode).toBe('ideas')
    expect(asks.filter(ask => ask.key !== 'ideas').every(ask => ask.mode === 'change')).toBe(true)
  })

  it('offers no text ask where the block holds no text of its own (the hero carousel, whose slides do)', () => {
    const capabilities = builderAssistantCapabilities(block('hero_carousel'))

    expect(capabilities).not.toContain('text')
    expect(capabilities).toContain('order')
  })

  it('offers image asks only where a setting holds images', () => {
    expect(builderAssistantCapabilities(block('faq'))).not.toContain('media')
  })

  it('leaves out what a design does not draw, whatever the design is called', () => {
    const banner = defineBlock({
      type: 'banner',
      purpose: 'A block for a test.',
      version: 1,
      kinds: ['section'],
      schema: z.object({ title: builderField.text(80).optional(), picture: builderField.ref('media', { onMissing: 'empty' }).optional() }),
      translatable: ['/title'],
      editor: { designSettings: { pictureOnly: ['picture'] } },
    })

    expect(builderAssistantCapabilities(banner)).toEqual(['text', 'media'])
    expect(builderAssistantCapabilities(banner, 'pictureOnly')).toEqual(['media'])
  })

  it('leaves out a static part setting its parent slot does not draw (hero_banner picture has no link; hero_showcase picture does)', () => {
    const image = block('image')

    expect(builderAssistantCapabilities(image, null, { parent: block('hero_banner'), slot: 'image' })).toEqual(['media'])
    expect(builderAssistantAsks(image, null, { parent: block('hero_banner'), slot: 'image' }).map(ask => ask.key)).toEqual(['chooseImage', 'altText'])
    expect(builderAssistantCapabilities(image, null, { parent: block('hero_showcase'), slot: 'image' })).toEqual(['media', 'links'])
    expect(builderAssistantAsks(image, null, { parent: block('hero_showcase'), slot: 'image' }).map(ask => ask.key)).toEqual(['chooseImage', 'altText', 'link'])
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
      hero: node('hero_banner@5', { heading: 'Μεγάλος τίτλος', subheading: 'Δείτε' }),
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
      hero: { '/heading': 'Big title', '/subheading': 'See' },
      [BUILDER_DOCUMENT_NODE_ID]: { '/seoTitle': 'Home' },
    },
  },
})

describe('the changes between the person\'s copy and the assistant\'s', () => {
  it('is nothing for the same copy, however its keys are ordered', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.draft.sections.hero!.settings = { subheading: 'Δείτε', heading: 'Μεγάλος τίτλος' }

    expect(builderAssistantChanges('template:home', current, proposed)).toEqual([])
  })

  it('names a rewritten setting with its text in every language', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.draft.sections.hero!.settings.heading = 'Τίτλος'
    proposed.i18n.en!.hero!['/heading'] = 'Title'

    expect(builderAssistantChanges('template:home', current, proposed)).toEqual([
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

    const changes = builderAssistantChanges('template:home', current, proposed)

    expect(changes.map(change => change.kind === 'setting' && [change.name, change.translatable, change.translations.map(({ locale }) => locale)])).toEqual([
      ['heading', true, ['en']],
      ['overlayOpacity', false, []],
    ])
  })

  it('names a translation the draft text does not change, and a setting the document itself holds', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.i18n.en!.hero!['/subheading'] = 'Look'
    proposed.draft.settings = { seoTitle: 'Νέα' }

    const changes = builderAssistantChanges('template:home', current, proposed, { documentTranslatable: ['/seoTitle'] })

    expect(changes.map(change => change.id)).toEqual(['setting:@document:seoTitle', 'setting:hero:subheading'])
    expect(changes[1]).toMatchObject({ before: 'Δείτε', after: 'Δείτε', translations: [{ locale: 'en', after: { '/subheading': 'Look' } }] })
  })

  it('counts a setting the assistant emptied as removed, and an empty one as the same as none', () => {
    const current = page()
    const proposed = structuredClone(current)
    delete proposed.draft.sections.hero!.settings.subheading
    proposed.draft.sections.note!.settings.title = ''

    expect(builderAssistantChanges('template:home', current, proposed).map(change => change.id)).toEqual(['setting:hero:subheading'])
  })

  it('names the nodes added, removed, hidden, and the order of the ones both copies list', () => {
    const current = page()
    const proposed = structuredClone(current)
    delete proposed.draft.sections.list!.blocks!.q1
    proposed.draft.sections.list!.blockOrder = ['q2', 'q3']
    proposed.draft.sections.list!.blocks!.q3 = node('faq_item@1', { question: 'Γ;' })
    proposed.draft.sections.note!.disabled = true
    proposed.draft.order = ['note', 'hero', 'list']

    const changes = builderAssistantChanges('template:home', current, proposed)

    expect(changes).toEqual(expect.arrayContaining([
      { kind: 'added', id: 'added:q3', nodeId: 'q3', parentId: 'list', index: 1 },
      { kind: 'removed', id: 'removed:q1', nodeId: 'q1' },
      { kind: 'visibility', id: 'visibility:note', nodeId: 'note', hidden: true },
      { kind: 'order', id: 'order:@document', parentId: undefined, before: ['hero', 'list', 'note'], after: ['note', 'hero', 'list'] },
    ]))
  })

  it('names a node moved under another parent once, as moved', () => {
    const current = page()
    const proposed = structuredClone(current)
    const moved = proposed.draft.sections.list!.blocks!.q2!
    delete proposed.draft.sections.list!.blocks!.q2
    proposed.draft.sections.list!.blockOrder = ['q1']
    proposed.draft.sections.note!.blocks = { q2: moved }
    proposed.draft.sections.note!.blockOrder = ['q2']

    expect(builderAssistantChanges('template:home', current, proposed).map(change => change.id)).toEqual(['moved:q2'])
  })

  describe('a section\'s static parts', () => {
    /** A page with a FAQ as its block holds it now: a question and its contact part. */
    const withParts = (): BuilderWorkingCopy => {
      const current = page()
      current.draft.sections.list = node('faq@3', { heading: 'Ερωτήσεις' }, {
        q1: node('faq_item@1', { question: 'Α;' }),
        [staticChildId('list', 'contactButton')]: node('button@1', {}),
      })
      return current
    }
    const part = staticChildId('list', 'contactButton')

    it('never takes a part out of a section that stays', () => {
      const current = withParts()
      const proposed = structuredClone(current)
      const { [part]: _dropped, ...questions } = proposed.draft.sections.list!.blocks!
      proposed.draft.sections.list!.blocks = questions
      proposed.draft.sections.list!.blockOrder = ['q1']

      expect(builderAssistantChanges('template:home', current, proposed)).toEqual([])
    })

    it('still names what happens to a part of a section that stays: its text, its hiding', () => {
      const current = withParts()
      const proposed = structuredClone(current)
      proposed.draft.sections.list!.blocks![part] = { ...node('button@1', { label: 'Γράψε μας' }), disabled: true }

      expect(builderAssistantChanges('template:home', current, proposed).map(change => change.id)).toEqual([`setting:${part}:label`, `visibility:${part}`])
    })

    it('makes a section\'s parts with the section: they are no changes of their own', () => {
      const current = withParts()
      const proposed = structuredClone(current)
      const extra = staticChildId('extra', 'contactButton')
      proposed.draft.sections.extra = node('faq@3', { heading: 'Νέο' }, { [extra]: { ...node('button@1', { label: 'Γράψε μας' }), disabled: true } })
      proposed.draft.order = [...proposed.draft.order, 'extra']
      proposed.i18n.en = { ...proposed.i18n.en, [extra]: { '/label': 'Write to us' } }

      const changes = builderAssistantChanges('template:home', current, proposed)
      expect(changes.map(change => change.id)).toEqual(['added:extra'])

      const kept = applyBuilderAssistantChanges('template:home', current, proposed, changes)
      expect(kept.draft.sections.extra!.blockOrder).toEqual([extra])
      expect(kept.draft.sections.extra!.blocks![extra]).toEqual({ ...node('button@1', { label: 'Γράψε μας' }), disabled: true })
      expect(kept.i18n.en![extra]).toEqual({ '/label': 'Write to us' })
    })
  })

  describe('an open slot of an added section', () => {
    const extras = staticChildId('extra', 'extras')
    /** A new banner whose `extras` part holds a button of its own, which has a translation. */
    const withNewBanner = (): BuilderWorkingCopy => {
      const proposed = structuredClone(page())
      proposed.draft.sections.extra = node('cta_banner@5', { heading: 'Νέο' }, { [extras]: node('element_group@1', {}, { x: node('button@1', { label: 'Αγορά' }) }) })
      proposed.draft.order = [...proposed.draft.order, 'extra']
      proposed.i18n.en = { ...proposed.i18n.en, x: { '/label': 'Buy' } }
      return proposed
    }

    it('offers the button as a change that waits for the section, through the part', () => {
      const changes = builderAssistantChanges('template:home', page(), withNewBanner())
      const button = changes.find(change => change.id === 'added:x')!

      expect(changes.map(change => change.id)).toContain('added:extra')
      expect(builderAssistantNeeds(button, changes)?.id).toBe('added:extra')
      expect(builderAssistantNeeds(button, changes.filter(change => change.id !== 'added:extra'))).toBeUndefined()
    })

    it('makes the part empty with the section and brings only the buttons that are kept, with their translations', () => {
      const proposed = withNewBanner()
      const changes = builderAssistantChanges('template:home', page(), proposed)

      const declined = applyBuilderAssistantChanges('template:home', page(), proposed, changes.filter(change => change.id !== 'added:x'))
      expect(declined.draft.sections.extra!.blocks![extras]!.blockOrder ?? []).toEqual([])
      expect(declined.i18n.en!.x).toBeUndefined()

      const kept = applyBuilderAssistantChanges('template:home', page(), proposed, changes)
      expect(kept.draft.sections.extra!.blocks![extras]!.blockOrder).toEqual(['x'])
      expect(kept.i18n.en!.x).toEqual({ '/label': 'Buy' })
    })
  })

  it('lists the nodes the changes touch, for the preview to outline', () => {
    const current = page()
    const proposed = structuredClone(current)
    proposed.draft.sections.hero!.settings.heading = 'Τίτλος'
    proposed.draft.sections.note!.disabled = true

    expect(builderAssistantChangedNodes(builderAssistantChanges('template:home', current, proposed))).toEqual(['hero', 'note'])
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
    const changes = builderAssistantChanges('template:home', base, proposed).filter(change => change.id === 'setting:hero:heading')

    const kept = applyBuilderAssistantChanges('template:home', edited, proposed, changes)

    expect(kept.draft.sections.hero!.settings.heading).toBe('Τίτλος')
    expect(kept.i18n.en!.hero!['/heading']).toBe('Title')
    expect(kept.draft.sections.list!.settings.heading).toBe('Συχνές ερωτήσεις')
    expect(kept.draft.sections.note!.settings.body).toBe('Σημείωση')
  })

  it('applies every change when none is left out, and leaves its argument alone', () => {
    const base = page()
    const proposed = proposal()
    const frozen = JSON.stringify(base)

    const kept = applyBuilderAssistantChanges('template:home', base, proposed, builderAssistantChanges('template:home', base, proposed))

    expect(kept).toEqual(proposed)
    expect(JSON.stringify(base)).toBe(frozen)
  })

  it('writes a document setting, and takes out a text the assistant cleared in a language', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.settings = { seoTitle: 'Νέα' }
    delete proposed.i18n.en!.hero!['/subheading']

    const kept = applyBuilderAssistantChanges('template:home', base, proposed, builderAssistantChanges('template:home', base, proposed))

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

    const kept = applyBuilderAssistantChanges('template:home', base, proposed, builderAssistantChanges('template:home', base, proposed))

    expect(kept.draft.sections.list!.blockOrder).toEqual(['q3', 'q2'])
    expect(Object.keys(kept.draft.sections.list!.blocks!)).toEqual(['q2', 'q3'])
    expect(kept.i18n.en!.q3).toEqual({ '/question': 'C?' })
    expect(kept.draft.order).toEqual(['note', 'hero', 'list'])
  })

  it('orders the nodes as proposed and keeps one the person added meanwhile after the one it followed', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.order = ['note', 'hero', 'list']
    const changes = builderAssistantChanges('template:home', base, proposed)
    const edited = structuredClone(base)
    edited.draft.sections.extra = node('rich_text@1', { body: 'Δική μου' })
    edited.draft.order = [...edited.draft.order, 'extra']

    expect(applyBuilderAssistantChanges('template:home', edited, proposed, changes).draft.order).toEqual(['note', 'extra', 'hero', 'list'])
  })
})

describe('what a change waits for', () => {
  it('is the addition of the node a moved or added node is put under, and nothing for any other change', () => {
    const base = page()
    const proposed = structuredClone(base)
    const q1 = proposed.draft.sections.list!.blocks!.q1!
    delete proposed.draft.sections.list!.blocks!.q1
    proposed.draft.sections.list!.blockOrder = ['q2']
    proposed.draft.sections.extra = node('faq@1', { heading: 'Νέο' }, { q1, c1: node('faq_item@1', { question: 'Νέα;' }) })
    proposed.draft.order = ['hero', 'list', 'note', 'extra']
    proposed.draft.sections.hero!.settings.heading = 'Άλλος'
    const changes = builderAssistantChanges('template:home', base, proposed)
    const byId = (id: string) => changes.find(change => change.id === id)!

    expect(builderAssistantNeeds(byId('moved:q1'), changes)?.id).toBe('added:extra')
    expect(builderAssistantNeeds(byId('added:c1'), changes)?.id).toBe('added:extra')
    expect(builderAssistantNeeds(byId('added:extra'), changes)).toBeUndefined()
    expect(builderAssistantNeeds(byId('setting:hero:heading'), changes)).toBeUndefined()
    // Once the addition is kept it is no longer among the changes, and nothing is waited for.
    expect(builderAssistantNeeds(byId('moved:q1'), changes.filter(change => change.id !== 'added:extra'))).toBeUndefined()
  })

  it('goes with an addition that is let go of: what is put under it, and what is put under that', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.sections.extra = node('faq@1', { heading: 'Νέο' }, { g: node('faq_item@1', { question: 'Νέα;' }, { c: node('faq_item@1', { question: 'Β;' }) }) })
    proposed.draft.order = [...proposed.draft.order, 'extra']
    proposed.draft.sections.hero!.settings.heading = 'Άλλος'
    const changes = builderAssistantChanges('template:home', base, proposed)

    expect(builderAssistantWithDependents(['added:extra'], changes).toSorted()).toEqual(['added:c', 'added:extra', 'added:g'])
    expect(builderAssistantWithDependents(['added:g'], changes).toSorted()).toEqual(['added:c', 'added:g'])
    expect(builderAssistantWithDependents(['setting:hero:heading'], changes)).toEqual(['setting:hero:heading'])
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
    const changes = builderAssistantChanges('template:home', base, proposed)

    for (const ordered of [changes, [...changes].reverse()]) {
      const kept = applyBuilderAssistantChanges('template:home', base, proposed, ordered)

      expect(kept.draft.sections.extra!.blockOrder).toEqual(['c1'])
      expect(Object.keys(kept.draft.sections.extra!.blocks!)).toEqual(['c1'])
      expect(kept.i18n.en!.c1).toEqual({ '/question': 'New?' })
    }
  })

  it('does not bring back a child of a new section the person did not keep', () => {
    const base = page()
    const proposed = withNewSection()
    const changes = builderAssistantChanges('template:home', base, proposed).filter(change => change.id !== 'added:c1')

    const kept = applyBuilderAssistantChanges('template:home', base, proposed, changes)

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
      return { base, proposed, changes: builderAssistantChanges('template:home', base, proposed) }
    }
    /** How many parents hold `id`: a node must have one. */
    const holders = (copy: BuilderWorkingCopy, id: string) => builderDocumentNodes(copy.draft).filter(entry => entry.node.blockOrder?.includes(id)).length

    it('moves with its move kept: it is in the new section and no longer in the old one', () => {
      const { base, proposed, changes } = moved()

      const kept = applyBuilderAssistantChanges('template:home', base, proposed, changes)

      expect(kept.draft.sections.extra!.blockOrder).toEqual(['q1'])
      expect(kept.draft.sections.list!.blockOrder).toEqual(['q2'])
      expect(holders(kept, 'q1')).toBe(1)
    })

    it('stays where it is when only the new section is kept', () => {
      const { base, proposed, changes } = moved()

      const kept = applyBuilderAssistantChanges('template:home', base, proposed, changes.filter(change => change.id === 'added:extra'))

      expect(kept.draft.sections.extra!.blockOrder).toBeUndefined()
      expect(kept.draft.sections.list!.blockOrder).toEqual(['q1', 'q2'])
      expect(holders(kept, 'q1')).toBe(1)
    })

    it('stays where it is when its move is kept but the new section is not', () => {
      const { base, proposed, changes } = moved()

      const kept = applyBuilderAssistantChanges('template:home', base, proposed, changes.filter(change => change.id !== 'added:extra'))

      expect(kept.draft.sections.list!.blockOrder).toEqual(['q1', 'q2'])
      expect(holders(kept, 'q1')).toBe(1)
    })
  })

  it('keeps a kept addition at its proposed place when the order changes too', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.sections.list!.blocks = { q2: proposed.draft.sections.list!.blocks!.q2!, x: node('faq_item@1', { question: 'Χ;' }), q1: proposed.draft.sections.list!.blocks!.q1! }
    proposed.draft.sections.list!.blockOrder = ['q2', 'x', 'q1']
    const changes = builderAssistantChanges('template:home', base, proposed)

    expect(applyBuilderAssistantChanges('template:home', base, proposed, changes).draft.sections.list!.blockOrder).toEqual(['q2', 'x', 'q1'])
    // Rejecting the addition leaves the reorder alone.
    expect(applyBuilderAssistantChanges('template:home', base, proposed, changes.filter(change => change.kind !== 'added')).draft.sections.list!.blockOrder).toEqual(['q2', 'q1'])
  })

  it('leaves a node the person added meanwhile after the one it followed', () => {
    const base = page()
    const proposed = structuredClone(base)
    proposed.draft.sections.list!.blockOrder = ['q2', 'q1']
    const changes = builderAssistantChanges('template:home', base, proposed)
    const edited = structuredClone(base)
    edited.draft.sections.list!.blocks!.mine = node('faq_item@1', { question: 'Δική μου;' })
    edited.draft.sections.list!.blockOrder = ['q1', 'mine', 'q2']

    expect(applyBuilderAssistantChanges('template:home', edited, proposed, changes).draft.sections.list!.blockOrder).toEqual(['q2', 'q1', 'mine'])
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
    const changes = builderAssistantChanges('template:home', base, proposed, { documentTranslatable: ['/seoTitle'] })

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

/**
 * The class of bug a Keep can have is a document the editor then cannot save:
 * a node under two parents, an order that does not name what it holds, a
 * translation of a node that is gone, a change that shows although it was not
 * kept. Each fixture is small enough to try EVERY subset of the changes the
 * assistant offers, and every result must be a document the storefront's own
 * parse takes whole.
 */
describe('keeping any subset of the changes', () => {
  const textSchema = z.object({ t: z.string().optional() })
  const sec = defineBlock({ type: 'sec', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: textSchema, translatable: ['/t'], children: { allowed: ['group', 'item'], maxDepth: 2 } })
  const group = defineBlock({ type: 'group', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: textSchema, translatable: ['/t'], children: { allowed: ['group', 'item'] } })
  const item = defineBlock({ type: 'item', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: textSchema, translatable: ['/t'] })
  /** A section with an open slot: its static `extras` part is a group that holds items. */
  const slotted = defineBlock({ type: 'slotted', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: textSchema, translatable: ['/t'], static: { extras: 'group' } })
  const registry = new Map<string, BlockDefinition>([sec, group, item, slotted].map(block => [block.type, block]))

  const n = (type: 'sec' | 'group' | 'item' | 'slotted', t: string, children?: Record<string, BuilderNode>, extra: Partial<BuilderNode> = {}): BuilderNode => ({
    type: `${type}@1`,
    settings: { t },
    ...(children && { blocks: children, blockOrder: Object.keys(children) }),
    ...extra,
  })
  const copyOf = (sections: Record<string, BuilderNode>, i18n: BuilderWorkingCopy['i18n'] = {}, settings?: Record<string, unknown>, order = Object.keys(sections)): BuilderWorkingCopy => ({
    draft: { ...(settings && { settings }), sections, order },
    i18n,
  })

  interface Fixture {
    name: string
    base: BuilderWorkingCopy
    proposed: BuilderWorkingCopy
    /** What the ask was about: a node id, or the whole document. */
    scope?: string
    /** What the person did to the copy while the assistant worked, when anything: Keep applies to THAT copy. */
    meanwhile?: (copy: BuilderWorkingCopy) => BuilderWorkingCopy
  }

  const fixtures: Fixture[] = [
    {
      name: 'a group moved with its children, one of them edited',
      base: copyOf(
        { a: n('sec', 'A', { x: n('group', 'X', { c: n('item', 'C'), d: n('item', 'D') }) }), b: n('sec', 'B', { y: n('item', 'Y') }) },
        { en: { c: { '/t': 'C-en' }, x: { '/t': 'X-en' } } },
      ),
      proposed: copyOf(
        { a: n('sec', 'A'), b: n('sec', 'B', { y: n('item', 'Y'), x: n('group', 'X', { c: n('item', 'C2'), d: n('item', 'D') }) }) },
        { en: { c: { '/t': 'C2-en' }, x: { '/t': 'X-en' } } },
      ),
    },
    {
      name: 'a new section with a new group and item, and a new item before an old one',
      base: copyOf({ a: n('sec', 'A', { x: n('item', 'X') }) }),
      proposed: copyOf(
        { a: n('sec', 'A', { e3: n('item', 'E3'), x: n('item', 'X') }), extra: n('sec', 'Extra', { e1: n('group', 'E1', { e2: n('item', 'E2') }) }) },
        { en: { e2: { '/t': 'E2-en' }, extra: { '/t': 'Extra-en' } } },
      ),
    },
    {
      name: 'a move into another section together with a reorder',
      base: copyOf({ a: n('sec', 'A', { q1: n('item', 'Q1'), q2: n('item', 'Q2'), q3: n('item', 'Q3') }), b: n('sec', 'B', { y: n('item', 'Y') }) }),
      proposed: copyOf({ a: n('sec', 'A', { q3: n('item', 'Q3'), q2: n('item', 'Q2') }), b: n('sec', 'B', { q1: n('item', 'Q1'), y: n('item', 'Y') }) }),
    },
    {
      name: 'a group removed, one child moved out and edited, a sibling edited, a new section added',
      base: copyOf(
        { a: n('sec', 'A', { x: n('group', 'X', { c: n('item', 'C'), d: n('item', 'D') }) }), b: n('sec', 'B', { y: n('item', 'Y') }) },
        { en: { c: { '/t': 'C-en' }, d: { '/t': 'D-en' }, x: { '/t': 'X-en' } } },
      ),
      proposed: copyOf(
        { a: n('sec', 'A', { z: n('item', 'Z') }), b: n('sec', 'B', { y: n('item', 'Y2'), c: n('item', 'C2') }) },
        { en: { c: { '/t': 'C2-en' }, y: { '/t': 'Y2-en' } } },
      ),
    },
    {
      name: 'settings with translations, a hidden section, an order of sections and the page\'s own setting',
      base: copyOf(
        { a: n('sec', 'A'), b: n('sec', 'B', undefined, { disabled: true }), c: n('sec', 'C') },
        { en: { a: { '/t': 'A-en' } } },
        { seoTitle: 'Αρχική' },
      ),
      proposed: copyOf(
        { c: n('sec', 'C2'), a: n('sec', 'A2'), b: n('sec', 'B') },
        { en: { a: { '/t': 'A2-en' }, c: { '/t': 'C2-en' }, [BUILDER_DOCUMENT_NODE_ID]: { '/seoTitle': 'Home' } } },
        { seoTitle: 'Νέα' },
        ['c', 'a', 'b'],
      ),
    },
    {
      name: 'two groups that swap places in the tree',
      base: copyOf({ a: n('sec', 'A', { x: n('group', 'X', { y: n('group', 'Y') }) }) }),
      proposed: copyOf({ a: n('sec', 'A', { y: n('group', 'Y', { x: n('group', 'X') }) }) }),
    },
    {
      name: 'a group moved with its children while the person deleted one of them meanwhile',
      meanwhile: copy => removeNode(copy, 'c'),
      base: copyOf(
        { a: n('sec', 'A', { x: n('group', 'X', { c: n('item', 'C'), d: n('item', 'D') }) }), b: n('sec', 'B', { y: n('item', 'Y') }) },
        { en: { c: { '/t': 'C-en' }, x: { '/t': 'X-en' } } },
      ),
      proposed: copyOf(
        { a: n('sec', 'A'), b: n('sec', 'B', { y: n('item', 'Y'), x: n('group', 'X2', { c: n('item', 'C2'), d: n('item', 'D') }) }) },
        { en: { c: { '/t': 'C2-en' }, x: { '/t': 'X2-en' } } },
      ),
    },
    {
      name: 'a reorder and an addition while the person added an item of their own meanwhile',
      meanwhile: copy => insertNode(copy, { parentId: 'a', index: 1 }, 'mine', n('item', 'Mine')),
      base: copyOf({ a: n('sec', 'A', { q1: n('item', 'Q1'), q2: n('item', 'Q2') }) }),
      proposed: copyOf({ a: n('sec', 'A', { q2: n('item', 'Q2'), x: n('item', 'X'), q1: n('item', 'Q1') }) }),
    },
    {
      name: 'a group moved out of a section that is then removed, with texts of its own',
      base: copyOf(
        { a: n('sec', 'A', { x: n('group', 'X', { c: n('item', 'C') }), z: n('item', 'Z') }), b: n('sec', 'B', { y: n('item', 'Y') }) },
        { en: { x: { '/t': 'X-en' }, c: { '/t': 'C-en' }, z: { '/t': 'Z-en' } } },
      ),
      proposed: copyOf(
        { b: n('sec', 'B', { y: n('item', 'Y'), x: n('group', 'X', { c: n('item', 'C') }) }) },
        { en: { x: { '/t': 'X-en' }, c: { '/t': 'C-en' } } },
      ),
    },
    {
      name: 'an addition whose id the person\'s copy has taken meanwhile',
      meanwhile: copy => insertNode(copy, { parentId: 'a', index: 0 }, 'x', n('item', 'Mine')),
      base: copyOf({ a: n('sec', 'A', { q1: n('item', 'Q1') }) }),
      proposed: copyOf({ a: n('sec', 'A', { q1: n('item', 'Q1'), x: n('item', 'X') }) }),
    },
    {
      name: 'a new section with an open slot holding a new item and an item moved in from another section',
      base: copyOf({ a: n('sec', 'A', { m: n('item', 'M'), q: n('item', 'Q') }) }, { en: { m: { '/t': 'M-en' } } }),
      proposed: copyOf(
        { a: n('sec', 'A', { q: n('item', 'Q') }), extra: n('slotted', 'Extra', { [staticChildId('extra', 'extras')]: n('group', 'Extras', { m: n('item', 'M'), w: n('item', 'W') }) }) },
        { en: { m: { '/t': 'M-en' }, w: { '/t': 'W-en' } } },
      ),
    },
    {
      name: 'an ask about one section, the proposal also touching another',
      scope: 'a',
      base: copyOf({ a: n('sec', 'A', { q1: n('item', 'Q1'), q2: n('item', 'Q2') }), note: n('sec', 'Note') }, { en: { a: { '/t': 'A-en' } } }),
      proposed: copyOf({ note: n('sec', 'Note2'), a: n('sec', 'A2', { q2: n('item', 'Q2'), q3: n('item', 'Q3') }) }, { en: { a: { '/t': 'A2-en' } } }, undefined, ['note', 'a']),
    },
  ]

  const walk = (copy: BuilderWorkingCopy): Array<{ id: string, node: BuilderNode, parentId?: string }> => builderDocumentNodes(copy.draft)
  const ids = (copy: BuilderWorkingCopy) => walk(copy).map(({ id }) => id)
  const parentOf = (copy: BuilderWorkingCopy, id: string) => walk(copy).find(entry => entry.id === id)?.parentId
  const has = (copy: BuilderWorkingCopy, id: string) => walk(copy).some(entry => entry.id === id)
  const nodeAt = (copy: BuilderWorkingCopy, id: string) => walk(copy).find(entry => entry.id === id)?.node
  const slice = (copy: BuilderWorkingCopy, locale: string, id: string) => copy.i18n[locale]?.[id] ?? {}
  const ancestors = (copy: BuilderWorkingCopy, id: string): string[] => {
    const parentId = parentOf(copy, id)
    return parentId === undefined ? [] : [parentId, ...ancestors(copy, parentId)]
  }

  /** Every way a document can be left in two minds, for one result: what is wrong, in words. */
  function soundProblems(result: BuilderWorkingCopy, label: string): string[] {
    const problems: string[] = []
    const all = ids(result)
    if (new Set(all).size !== all.length) problems.push(`${label}: an id has two parents`)
    if (result.draft.order.toSorted().join() !== Object.keys(result.draft.sections).toSorted().join()) problems.push(`${label}: the sections' order`)
    for (const { id, node } of walk(result)) {
      if ((node.blockOrder ?? []).toSorted().join() !== Object.keys(node.blocks ?? {}).toSorted().join()) problems.push(`${label}: the order of ${id}`)
      if (Boolean(node.blocks) !== Boolean(node.blockOrder)) problems.push(`${label}: ${id} holds blocks and an order apart`)
    }
    for (const [locale, nodes] of Object.entries(result.i18n)) {
      for (const id of Object.keys(nodes)) {
        if (id !== BUILDER_DOCUMENT_NODE_ID && !all.includes(id)) problems.push(`${label}: a ${locale} text of the missing ${id}`)
      }
    }
    const skipped: unknown[] = []
    parseDocument(result.draft, 'page', registry, { featureOn: () => true, onSkip: skip => skipped.push(skip) })
    if (skipped.length > 0) problems.push(`${label}: the storefront's own parse skipped ${JSON.stringify(skipped)}`)
    return problems
  }

  /** What shows although it was not kept, or is gone although nothing kept took it: what is wrong, in words. */
  function leakProblems(base: BuilderWorkingCopy, result: BuilderWorkingCopy, changes: readonly BuilderAssistantChange[], kept: ReadonlySet<string>, label: string): string[] {
    const problems: string[] = []
    const differ = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)
    // No node is lost but by a removal that was kept, and none appears but by an addition that was kept.
    for (const id of ids(base)) {
      // Lost only by a removal that is the nearest kept move or removal on its way up: a node that moved out of a removed section was moved first.
      const nearest = [id, ...ancestors(base, id)].find(on => kept.has(`removed:${on}`) || kept.has(`moved:${on}`))
      const removedWith = nearest !== undefined && kept.has(`removed:${nearest}`)
      if (!removedWith && !has(result, id)) problems.push(`${label}: ${id} was lost`)
    }
    for (const id of ids(result)) {
      // A static part comes with its section (`staticChildId(<section>, <slot>)`): it appears with the kept addition of that section.
      const comesWith = kept.has(`added:${parentOf(result, id)}`) && id.startsWith(`${parentOf(result, id)}-`)
      if (!has(base, id) && !kept.has(`added:${id}`) && !comesWith) problems.push(`${label}: ${id} appeared`)
    }
    // A node nothing kept touches is the person's, as it was: its settings and its texts in every language, wherever it now sits.
    for (const id of ids(base)) {
      if (!has(result, id) || [...kept].some(key => key.startsWith(`setting:${id}:`))) continue
      if (differ(nodeAt(result, id)!.settings, nodeAt(base, id)!.settings)) problems.push(`${label}: the settings of ${id}`)
      for (const locale of new Set([...Object.keys(base.i18n), ...Object.keys(result.i18n)])) {
        if (differ(slice(result, locale, id), slice(base, locale, id))) problems.push(`${label}: the ${locale} texts of ${id}`)
      }
    }
    for (const change of changes.filter(({ id }) => !kept.has(id))) {
      const where = `${label}: ${change.id} was not kept`
      if (change.kind === 'setting') {
        const isDocument = change.nodeId === BUILDER_DOCUMENT_NODE_ID
        const was = isDocument ? base.draft.settings ?? {} : nodeAt(base, change.nodeId)?.settings ?? {}
        const now = isDocument ? result.draft.settings ?? {} : nodeAt(result, change.nodeId)?.settings
        if (now && differ(now[change.name], was[change.name])) problems.push(`${where}: its value shows`)
        for (const { locale } of change.translations) {
          const only = (copy: BuilderWorkingCopy) => Object.entries(slice(copy, locale, change.nodeId)).filter(([pointer]) => pointer === `/${change.name}`)
          if ((isDocument || has(result, change.nodeId)) && differ(only(result), only(base))) problems.push(`${where}: its ${locale} text shows`)
        }
      }
      else if (change.kind === 'visibility') {
        const now = nodeAt(result, change.nodeId)
        if (now && (now.disabled === true) !== (nodeAt(base, change.nodeId)!.disabled === true)) problems.push(`${where}: it shows`)
      }
      else if (change.kind === 'moved') {
        if (has(result, change.nodeId) && parentOf(result, change.nodeId) !== parentOf(base, change.nodeId)) problems.push(`${where}: the node moved`)
      }
      else if (change.kind === 'added') {
        if (!has(base, change.nodeId) && has(result, change.nodeId)) problems.push(`${where}: the node is there`)
      }
      else if (change.kind === 'order') {
        const listOf = (copy: BuilderWorkingCopy) => change.parentId === undefined ? copy.draft.order : nodeAt(copy, change.parentId)?.blockOrder ?? []
        const now = listOf(result)
        const shared = listOf(base).filter(id => now.includes(id) && parentOf(base, id) === parentOf(result, id))
        if (differ(now.filter(id => shared.includes(id)), shared)) problems.push(`${where}: the order changed`)
      }
    }
    return problems
  }

  describe.each(fixtures)('$name', ({ base: written, proposed, scope, meanwhile }) => {
    // The assistant read `written`; the person's copy by the time they keep is `base`.
    const base = meanwhile ? meanwhile(written) : written
    const offered = (() => {
      const all = builderAssistantChanges('template:home', written, proposed, { blocks: registry, documentTranslatable: ['/seoTitle'] })
      return scope === undefined ? all : builderAssistantChangesWithin(all, written, proposed, scope)
    })()

    it('offers few enough changes to try every subset', () => {
      expect(offered.length).toBeGreaterThan(0)
      expect(offered.length).toBeLessThanOrEqual(13)
    })

    it('leaves a sound document, and nothing that was not kept, for every subset of the changes', () => {
      const problems: string[] = []
      for (let mask = 0; mask < 2 ** offered.length; mask++) {
        const subset = offered.filter((_, index) => (mask >> index) & 1)
        const kept = new Set(subset.map(({ id }) => id))
        const label = `{${subset.map(({ id }) => id).join(', ')}}`
        const result = applyBuilderAssistantChanges('template:home', base, proposed, subset, { blocks: registry })

        problems.push(...soundProblems(result, label), ...leakProblems(base, result, offered, kept, label))
      }

      expect(problems).toEqual([])
    })

    it('leaves the copy as it is when nothing is kept', () => {
      expect(applyBuilderAssistantChanges('template:home', base, proposed, [], { blocks: registry })).toEqual(base)
    })

    it.runIf(!meanwhile && scope === undefined)('makes the proposal of keeping all of them', () => {
      expect(applyBuilderAssistantChanges('template:home', base, proposed, offered, { blocks: registry })).toEqual(proposed)
    })

    it.runIf(scope !== undefined)('leaves the nodes outside the ask as the copy has them, whatever the proposal said', () => {
      const all = applyBuilderAssistantChanges('template:home', base, proposed, offered, { blocks: registry })

      expect(nodeAt(all, 'note')).toEqual(nodeAt(base, 'note'))
      expect(nodeAt(all, 'a')!.settings).toEqual(nodeAt(proposed, 'a')!.settings)
    })
  })
})

describe('a page\'s working part, whatever the assistant proposes', () => {
  const form: BuilderNode = { type: 'contact_form@1', settings: {} }
  const text: BuilderNode = { type: 'rich_text@1', settings: { content: '<p>Γεια</p>' } }
  const page = (sections: Record<string, BuilderNode>): BuilderWorkingCopy => ({ draft: { sections, order: Object.keys(sections) }, i18n: {} })
  const current = page({ text, form })

  it.each([
    ['taken out', page({ text })],
    ['hidden', page({ text, form: { ...form, disabled: true } })],
    ['put in again', page({ text, form, again: form })],
    ['put inside another section', page({ text: { ...text, blocks: { form }, blockOrder: ['form'] } })],
  ])('is not offered to be %s', (_case, proposed) => {
    expect(builderAssistantChanges('template:contact', current, proposed)).toEqual([])
  })

  it('is offered to be moved', () => {
    const changes = builderAssistantChanges('template:contact', current, page({ form, text }))

    expect(changes.map(({ kind }) => kind)).toEqual(['order'])
    expect(applyBuilderAssistantChanges('template:contact', current, page({ form, text }), changes).draft.order).toEqual(['form', 'text'])
  })
  it('is not offered in another block\'s settings or visibility when the proposal has one under its id', () => {
    const other: BuilderNode = { type: 'rich_text@1', settings: { content: '<p>Άλλο</p>' }, disabled: true }
    expect(builderAssistantChanges('template:contact', current, page({ text, form: other }))).toEqual([])
  })

  it('is told by the document it stands in: elsewhere the same form is a section like any other', () => {
    expect(builderAssistantChanges('template:home', current, page({ text })).map(({ kind }) => kind)).toEqual(['removed'])
  })
})

describe('the working part of the header or the footer, whatever the assistant proposes', () => {
  const free: BuilderNode = { type: 'free_section@1', settings: {} }
  const page = (sections: Record<string, BuilderNode>): BuilderWorkingCopy => ({ draft: { sections, order: Object.keys(sections) }, i18n: {} })

  describe.each([
    ['group:footer', { type: 'footer_menu@1', settings: {} }],
    ['group:header', { type: 'header_menu@1', settings: {} }],
  ] as const)('%s', (documentKey, menu) => {
    const current = page({ menu })

    it.each([
      ['taken out', page({}), []],
      ['taken out for another section', page({ free }), ['added:free']],
      ['hidden', page({ menu: { ...menu, disabled: true } }), []],
      ['put in again', page({ menu, again: menu }), []],
    ])('is not offered to be %s', (_case, proposed, offered) => {
      expect(builderAssistantChanges(documentKey, current, proposed).map(({ id }) => id)).toEqual(offered)
    })

    it('takes a free section above it', () => {
      const proposed = page({ free, menu })
      const changes = builderAssistantChanges(documentKey, current, proposed)

      expect(changes.map(({ kind }) => kind)).toEqual(['added'])
      expect(applyBuilderAssistantChanges(documentKey, current, proposed, changes).draft.order).toEqual(['free', 'menu'])
    })

    it('offers nothing of a second one, nor of what the person\'s holds, and a link in the person\'s own', () => {
      const link = (label: string): BuilderNode => ({ type: 'menu_link@1', settings: { label } })
      const holding = (links: Record<string, BuilderNode>): BuilderNode => ({ ...menu, blocks: links, blockOrder: Object.keys(links) })
      const own = page({ menu: holding({ first: link('Πρώτος') }) })
      const offered = (proposed: BuilderWorkingCopy) => builderAssistantChanges(documentKey, own, proposed).map(({ id }) => id)

      // New in a second one, moved to it, or only in it.
      expect(offered(page({ menu: holding({ first: link('Πρώτος') }), again: holding({ second: link('Δεύτερος') }) }))).toEqual([])
      expect(offered(page({ menu, again: holding({ first: link('Αλλιώς'), second: link('Δεύτερος') }) }))).toEqual([])
      expect(offered(page({ again: holding({ second: link('Δεύτερος') }) }))).toEqual([])
      // Left out, or another block under its id: what it holds stays.
      expect(offered(page({}))).toEqual([])
      expect(offered(page({ menu: { ...free, disabled: true } }))).toEqual([])
      const two = page({ menu: holding({ first: link('Πρώτος'), second: link('Δεύτερος') }) })
      expect(builderAssistantChanges(documentKey, two, page({ menu: { ...holding({ second: link('Δεύτερος'), first: link('Πρώτος') }), type: 'free_section@1' } }))).toEqual([])
      // In the person's own they are changes like any other.
      expect(offered(page({ menu: holding({ second: link('Δεύτερος') }) }))).toEqual(['added:second', 'removed:first'])
    })
  })
})

describe('a working part that stays first, whatever the assistant proposes', () => {
  const badge: BuilderNode = { type: 'badge@1', settings: { label: 'Δώρο' } }
  const cart: BuilderNode = { type: 'cart_main@1', settings: {}, blocks: { 'cart-extras': { type: 'element_group@1', settings: {}, blocks: { badge }, blockOrder: ['badge'] } }, blockOrder: ['cart-extras'] }
  const text = (content: string): BuilderNode => ({ type: 'rich_text@1', settings: { content } })
  const page = (sections: Record<string, BuilderNode>, i18n: BuilderWorkingCopy['i18n'] = {}): BuilderWorkingCopy => ({ draft: { sections, order: Object.keys(sections) }, i18n })
  const current = page({ cart, text: text('Κείμενο') }, { en: { badge: { '/label': 'Gift' } } })

  it.each([
    ['above it', page({ news: text('Νέο'), cart, text: text('Κείμενο') }, current.i18n)],
    ['in place of it', page({ news: text('Νέο'), text: text('Κείμενο') })],
    ['beside it inside another', page({ news: text('Νέο'), text: { ...text('Κείμενο'), blocks: { cart }, blockOrder: ['cart'] } }, current.i18n)],
  ])('has a section proposed %s below it, and all it holds as it was', (_case, proposed) => {
    const changes = builderAssistantChanges('template:cart', current, proposed)
    expect(changes.map(({ id }) => id)).toEqual(['added:news'])

    const kept = applyBuilderAssistantChanges('template:cart', current, proposed, changes)
    expect(kept.draft.order).toEqual(['cart', 'news', 'text'])
    expect([kept.draft.sections.cart, kept.i18n]).toEqual([cart, current.i18n])
  })

  it('is in no order that is offered', () => {
    const three = page({ cart, text: text('Κείμενο'), last: text('Τέλος') }, current.i18n)
    expect(builderAssistantChanges('template:cart', three, page({ text: text('Κείμενο'), cart, last: text('Τέλος') }, current.i18n))).toEqual([])

    const proposed = page({ last: text('Τέλος'), cart, text: text('Κείμενο') }, current.i18n)
    const changes = builderAssistantChanges('template:cart', three, proposed)
    expect(changes).toEqual([{ kind: 'order', id: 'order:@document', parentId: undefined, before: ['text', 'last'], after: ['last', 'text'] }])
    expect(applyBuilderAssistantChanges('template:cart', three, proposed, changes).draft.order).toEqual(['cart', 'last', 'text'])
  })
})
