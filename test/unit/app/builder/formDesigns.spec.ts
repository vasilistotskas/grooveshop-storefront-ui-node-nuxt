import { describe, expect, it } from 'vitest'
import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'
import { builderFormDesigns, builderFormFromDesign } from '~/utils/builderFormDesigns'
import { builderPresetNode } from '~/utils/builderLibrary'
import { settingAtKeys } from '~/utils/builderWorkingCopy'
import { builderTranslatedSettings } from '~/utils/builderTranslation'
import { parseDocument } from '~~/shared/builder/document'
import { FIELD_TYPES } from '~~/shared/builder/nuxt-ui/blocks'
import { parsePointer } from '~~/shared/builder/pointers'
import { staticSlotOf } from '~~/shared/builder/staticParts'
import type { BuilderNode } from '~~/shared/types/builder'
import { realBlocks } from '~~/test/helpers/realBlocks'

/** The forms the library offers ready: each can be saved and published as it is, in Greek and in English, and asks for nothing the law keeps apart. */
const blocks = new Map(realBlocks.map(block => [block.type, block]))
const definitionOf = (node: BuilderNode) => blocks.get(node.type.split('@')[0]!)!
const nodesOf = (id: string, node: BuilderNode): [string, BuilderNode][] => [[id, node], ...Object.entries(node.blocks ?? {}).flatMap(([childId, child]) => nodesOf(childId, child))]
let made = 0
const newId = () => `new-${++made}`

it('are a few, each named in both languages', () => {
  expect([...builderFormDesigns.keys()]).toEqual(['quote', 'visit'])
  for (const labels of [el, en]) expect(Object.keys(labels.formDesigns)).toEqual([...builderFormDesigns.keys()])
})

describe.each([...builderFormDesigns])('the form %s', (_name, design) => {
  const nodes = nodesOf('form', design.node)

  it('is one its blocks take unchanged, in a free section', () => {
    const document = { sections: { free: { type: 'free_section@1', settings: {}, blocks: { form: design.node }, blockOrder: ['form'] } }, order: ['free'] }
    expect(parseDocument(document, 'page', blocks, { featureOn: () => true }).sections).toEqual(document.sections)
    expect(design.node.blockOrder!.filter(id => staticSlotOf(definitionOf(design.node), 'form', id) !== undefined)).toEqual(['form-submitButton'])
  })

  // Django's `form_issues`: what stops a publish.
  it('has all a publish asks for: a name, a purpose, and words on each field and each choice', () => {
    expect(design.node.settings).toMatchObject({ name: expect.stringMatching(/\S/), purpose: expect.stringMatching(/\S/), thanks: expect.stringMatching(/\S/) })
    const asked = nodes.filter(([, node]) => FIELD_TYPES.some(type => node.type.startsWith(type)))
    expect(asked.length).toBeGreaterThan(3)
    expect(asked.filter(([, { settings }]) => !settings.label)).toEqual([])
    expect(asked.filter(([, node]) => /^(?:select|radio_group|checkbox_group)@/.test(node.type) && !node.blockOrder?.length)).toEqual([])
  })

  it('says every text in English too, within the length its setting takes', () => {
    const texts = nodes.flatMap(([id, node]) => definitionOf(node).translatable.filter(pointer => settingAtKeys(node.settings, parsePointer(pointer)) !== undefined).map(pointer => `${id} ${pointer}`))
    expect(Object.keys(design.i18n)).toEqual(['en'])
    expect(Object.entries(design.i18n.en!).flatMap(([id, said]) => Object.keys(said).map(pointer => `${id} ${pointer}`)).sort()).toEqual(texts.sort())
    for (const [id, node] of nodes) expect(definitionOf(node).schema.safeParse(builderTranslatedSettings(node.settings, design.i18n.en![id])).success, id).toBe(true)
  })

  it('asks for no data of a special category, no password and no card', () => {
    expect(JSON.stringify(design)).not.toMatch(/υγεί|ασθέν|πάθη|φάρμακ|θρησκ|κόμμα|health|medical|allerg|religio|password|κωδικ|κάρτα|card/i)
  })

  it('goes in a page under ids of its own, its button\'s with it, in the languages the store serves', () => {
    const place = (locales: string[]) => builderFormFromDesign(design, { blocks, locales, newId })
    const first = place(['el', 'en'])
    const second = place(['el'])
    const ids = (form: typeof first) => nodesOf(form.id, form.node).map(([id]) => id)
    expect(new Set([...ids(first), ...ids(second)]).size).toBe(nodes.length * 2)
    expect(first.node.blockOrder!.at(-1)).toBe(`${first.id}-submitButton`)
    expect(Object.keys(first.i18n.en!).sort()).toEqual(ids(first).filter(id => id in first.i18n.en!).sort())
    expect(Object.keys(first.i18n.en!).length).toBe(Object.keys(design.i18n.en!).length)
    expect(second.i18n).toEqual({})
  })
})

describe('the ready kinds of a line of text', () => {
  const text = (type: string, preset: string) => (el.presets as Record<string, Record<string, Record<string, string>>>)[type]?.[preset]

  it('are a name, an email, a phone and an address, each with its words and what makes it one', () => {
    const input = blocks.get('input')!
    const kinds = input.presets!.map(({ id }) => id).filter(id => id !== 'default')
    for (const labels of [el, en]) expect(Object.keys(labels.presetNames.input)).toEqual(kinds)
    expect(kinds.map(kind => builderPresetNode(input, kind, blocks, text, 'i', newId).settings)).toEqual([
      { autocomplete: 'name', required: true, label: 'Ονοματεπώνυμο' },
      { type: 'email', required: true, label: 'Email' },
      { type: 'tel', label: 'Τηλέφωνο' },
      { autocomplete: 'address-line1', label: 'Διεύθυνση' },
    ])
  })
})
