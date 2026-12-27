import { describe, expect, it } from 'vitest'
import el from '~/builder/labels/el.json'
import { builderPresetNode } from '~/utils/builderLibrary'
import { staticChildId, staticSlotOf } from '~~/shared/builder/staticParts'
import { BUILDER_DEFAULT_PRESET } from '~~/shared/constants/builderEditor'
import type { BlockDefinition, BuilderNode } from '~~/shared/types/builder'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * What the add-section library inserts: every block it can offer has a
 * default preset, and that preset, with its text filled in from the labels
 * in the language a draft is written in, is a node a draft save accepts: its
 * settings parse with the block's schema, and its children are of types the
 * block allows, no more than it holds, and themselves valid.
 */
const blocks = new Map(realBlocks.map(block => [block.type, block]))
/**
 * The blocks the library cannot offer yet: each needs an image, which is no
 * text a preset can hold, until the media picker. Every other block is offered.
 */
const AWAITING_MEDIA = ['gallery_image', 'hero_slide']
const offered = [...blocks.values()].filter(block => !block.deprecated && !AWAITING_MEDIA.includes(block.type))

const presetText = (type: string, preset: string) =>
  (el.presets as Record<string, Record<string, Record<string, string>> | undefined>)[type]?.[preset]

let counter = 0
const newId = () => `n${++counter}`

/** What is wrong with a node `id`, as a save would see it: none for a valid one. */
function problems(node: BuilderNode, path: string, id: string): string[] {
  const type = node.type.split('@')[0]!
  const definition = blocks.get(type)!
  const found: string[] = []
  const settings = definition.schema.safeParse(node.settings)
  if (!settings.success) found.push(`${path}: ${settings.error.issues.map(issue => `${issue.path.join('.')} ${issue.code}`).join(', ')}`)
  const children = node.blockOrder ?? []
  if (definition.limits.maxBlocks !== undefined && children.length > definition.limits.maxBlocks) found.push(`${path}: ${children.length} children, at most ${definition.limits.maxBlocks}`)
  for (const childId of children) {
    const child = node.blocks![childId]!
    const childType = child.type.split('@')[0]!
    const slot = staticSlotOf(definition, id, childId)
    const fits = slot === undefined ? definition.children.allowed.includes(childType) : definition.static[slot] === childType
    if (!fits) found.push(`${path}/${childId}: ${childType} may not sit in ${type}`)
    found.push(...problems(child, `${path}/${childType}`, childId))
  }
  for (const slot of Object.keys(definition.static)) {
    if (!children.includes(staticChildId(id, slot))) found.push(`${path}: its ${slot} part is missing`)
  }
  return found
}

describe('the presets the library inserts', () => {
  it.each(offered.map(block => [block.type, block] as const))('%s has a default preset that saves', (_type, block) => {
    expect(block.presets?.map(({ id }) => id)).toContain(BUILDER_DEFAULT_PRESET)

    expect(problems(builderPresetNode(block, BUILDER_DEFAULT_PRESET, blocks, presetText, 'preset', newId), block.type, 'preset')).toEqual([])
  })

  it('offers every block but those awaiting the media picker, which have no preset to insert', () => {
    const withoutPreset = [...blocks.values()].filter(block => !block.deprecated && !block.presets?.length).map(block => block.type).sort()

    expect(withoutPreset).toEqual(AWAITING_MEDIA)
  })

  it('lists every section under a group of the library, and a block that only sits inside another under none', () => {
    const misplaced = offered.filter(block => Boolean(block.editor.category) !== block.kinds.includes('section')).map(block => block.type)

    expect(misplaced).toEqual([])
  })

  it('start no element of a free section with an instruction, a made-up name or a number: what an owner leaves as it is would be on the shop', () => {
    const elements = blocks.get('free_section')!.children.allowed.flatMap(type => [type, ...blocks.get(type)!.children.allowed])
    const words = Object.fromEntries([...new Set(elements)].sort().flatMap(type => presetText(type, BUILDER_DEFAULT_PRESET) ? [[type, Object.values(presetText(type, BUILDER_DEFAULT_PRESET)!)]] : []))
    expect(words).toEqual({
      badge: ['Νέο'], button: ['Δείτε τα προϊόντα'], ...Object.fromEntries(['modal', 'slideover', 'popover', 'dropdown_menu', 'collapsible'].map(type => [type, ['Δείτε περισσότερα']])), chat_message: ['Πότε θα λάβω την παραγγελία μου;'], chat_shimmer: ['Ετοιμάζεται τώρα'],
      empty: ['Έρχεται σύντομα', 'Ετοιμάζουμε κάτι νέο.'], kbd: ['Enter'], link: ['Δείτε περισσότερα'], page_logos: ['Οι μάρκες μας'],
    })
    const numbers = [...new Set(elements)].filter(type => Object.entries(blocks.get(type)!.editor.starts ?? {}).some(([setting, value]) => setting !== 'size' && typeof value !== 'boolean' && typeof value !== 'string' && setting !== 'to'))
    expect(numbers).toEqual([])
  })

  /** A preset names a setting of the block or of one of its static parts. */
  const hasSetting = (block: BlockDefinition, path: string): boolean => {
    const [name, field, ...rest] = path.split('.')
    if (field === undefined) return Object.hasOwn(block.schema.shape, name!)
    const part = blocks.get(block.static[name!]!)
    return !!part && !rest.length && Object.hasOwn(part.schema.shape, field)
  }

  it('rejects a misspelled field on a static part', () => {
    const hero = blocks.get('hero_showcase')!
    expect(hasSetting(hero, 'primaryButton.lable')).toBe(false)
  })

  it('names text only for presets and settings that exist', () => {
    const stray = Object.entries(el.presets as Record<string, Record<string, Record<string, string>>>).flatMap(([type, presets]) =>
      Object.entries(presets).flatMap(([preset, settings]) => {
        const block = blocks.get(type)
        if (!block?.presets?.some(({ id }) => id === preset)) return [`${type}.${preset}`]
        return Object.keys(settings).filter(path => !hasSetting(block, path)).map(path => `${type}.${preset}.${path}`)
      }))

    expect(stray).toEqual([])
  })

  it('start a button the merchant adds with words and a link, and leave a section\'s own to the section', () => {
    const added = builderPresetNode(blocks.get('button')!, BUILDER_DEFAULT_PRESET, blocks, presetText, 'b', newId)
    const hero = builderPresetNode(blocks.get('hero_showcase')!, BUILDER_DEFAULT_PRESET, blocks, presetText, 'h', newId)

    expect(added.settings).toEqual({ label: el.presets.button.default.label, to: { route: '/products' } })
    expect(hero.blocks![staticChildId('h', 'primaryButton')]!.settings).toEqual({})
  })

  it.each(['modal', 'slideover', 'popover', 'dropdown_menu', 'collapsible'] as const)('give %s a button with words on it, and nothing of them to itself', (type) => {
    const added = builderPresetNode(blocks.get(type)!, BUILDER_DEFAULT_PRESET, blocks, presetText, 'w', newId)

    expect(added.blocks![staticChildId('w', 'trigger')]!.settings).toEqual({ label: el.presets[type].default['trigger.label'] })
    expect(added.settings).toEqual({})
  })
})
