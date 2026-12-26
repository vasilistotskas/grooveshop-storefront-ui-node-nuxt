import { afterEach, describe, expect, it, vi } from 'vitest'
import { readSaved, writtenFiles } from '~~/scripts/builder/nuxt-ui/generate'
import type { NuxtUiSaved } from '~~/scripts/builder/nuxt-ui/generate'
import { readNuxtUi } from '~~/scripts/builder/nuxt-ui/read'
import type { NuxtUiComponentFacts, NuxtUiPropFacts } from '~~/scripts/builder/nuxt-ui/read'
import type { NuxtUiUpgrades } from '~~/scripts/builder/nuxt-ui/upgrades'
import { parseDocument } from '~~/shared/builder/document'
import { upgradeNode } from '~~/shared/builder/upgrade'
import type { BlockDefinition, BuilderNode } from '~~/shared/types/builder'
import cases from '~~/test/fixtures/builder/upgrade-cases.json'

/**
 * An update of Nuxt UI that takes something from what stores have saved, from
 * the package to a page: the generator writes the next version of the element
 * with its steps, a person says what took the place of what, and the stored
 * node is brought on, as Django brings it (`upgrade-cases.json` has the same
 * update, by the name below).
 */
const ELEMENTS = 'shared/builder/nuxt-ui/elements.json'
const UPGRADES = 'shared/builder/nuxt-ui/upgrades.json'
const installed = readNuxtUi(process.cwd())
const saved = readSaved(process.cwd())
const THE_CASE = cases.find(({ name }) => name.startsWith('an update of Nuxt UI'))!

type Change = (component: NuxtUiComponentFacts) => Partial<NuxtUiComponentFacts>
const updated = (changes: Readonly<Record<string, Change>>) => installed.map(component => component.folder === '' && changes[component.name] ? { ...component, ...changes[component.name]!(component) } : component)
const without = (props: Readonly<Record<string, NuxtUiPropFacts>>, ...names: string[]) => Object.fromEntries(Object.entries(props).filter(([name]) => !names.includes(name)))
const choosing = (prop: NuxtUiPropFacts, change: (values: (string | number)[]) => (string | number)[]): NuxtUiPropFacts => ({ ...prop, values: change(prop.values!) })
const swapped = <T>(list: readonly T[], from: T, to: T) => list.map(entry => entry === from ? to : entry)

/** What the generator writes for a Nuxt UI, over what is saved: the elements and the steps. */
function generated(components: readonly NuxtUiComponentFacts[], over: NuxtUiSaved = saved): NuxtUiSaved {
  const files = writtenFiles(components, over)
  return { elements: JSON.parse(files[ELEMENTS]!) as NuxtUiSaved['elements'], upgrades: JSON.parse(files[UPGRADES]!) as NuxtUiUpgrades }
}
/** Only the steps an update adds, whatever the real elements have by now. */
const addedTo = (type: string, components: readonly NuxtUiComponentFacts[]) => Object.values(generated(components).upgrades[type] ?? {}).slice(Object.keys(saved.upgrades[type] ?? {}).length)
const stopsOn = (components: readonly NuxtUiComponentFacts[]) => {
  try {
    generated(components)
    return []
  }
  catch (error) {
    return (error as Error).message.split('\n').slice(1)
  }
}

/** The blocks a build with these two files has. */
async function blocksOf({ elements, upgrades }: NuxtUiSaved): Promise<Map<string, BlockDefinition>> {
  vi.resetModules()
  vi.doMock('~~/shared/builder/nuxt-ui/elements.json', () => ({ default: elements }))
  vi.doMock('~~/shared/builder/nuxt-ui/upgrades.json', () => ({ default: upgrades }))
  const { realBlocks } = await import('~~/test/helpers/realBlocks')
  return new Map(realBlocks.map(block => [block.type, block]))
}
afterEach(() => {
  vi.doUnmock('~~/shared/builder/nuxt-ui/elements.json')
  vi.doUnmock('~~/shared/builder/nuxt-ui/upgrades.json')
})

describe('an update of Nuxt UI that takes something away', () => {
  const update = updated({ Empty: ({ props, slots, themeSlots }) => ({
    props: { ...without(props, 'avatar', 'title'), caption: props.title!, variant: choosing(props.variant!, values => swapped(values, 'subtle', 'faint')) },
    slots: [...slots, 'bottom'],
    themeSlots: swapped(themeSlots, 'header', 'head'),
  }) })

  it('is the next version of the element: its steps written, and what only a person can say left open', () => {
    expect(addedTo('empty', update)).toEqual([[
      { do: 'drop', at: '/avatar' },
      { do: 'decide', at: '/title', between: ['/caption'] },
      { do: 'decide', at: '/variant/subtle', between: ['faint'] },
      { do: 'decide', at: '/style/header', between: ['/style/head'] },
      { do: 'part', slot: 'bottom', type: 'element_slot@1', settings: {} },
    ]])
  })

  it('builds nothing until it is said', async () => {
    await expect(blocksOf(generated(update))).rejects.toThrow('defineBlock(empty): /title is gone, and /caption is new')
  })

  it('opens the pages of before, in every language, once it is said', async () => {
    const written = generated(update)
    const from = Object.keys(saved.upgrades.empty ?? {}).length + 1
    written.upgrades.empty![from] = THE_CASE.block!.upgrade[1] as NuxtUiUpgrades[string][string]
    const blocks = await blocksOf(written)
    const empty = blocks.get('empty')!
    const before = { ...THE_CASE.before, type: `empty@${from}` } as unknown as BuilderNode

    expect(empty.version).toBe(from + 1)
    expect(upgradeNode(before, empty, THE_CASE.id!)).toEqual({ ...THE_CASE.after, type: `empty@${from + 1}` })
    expect([...empty.translatable].toSorted()).toEqual(THE_CASE.block!.translatable.toSorted())

    const skipped: unknown[] = []
    const page = parseDocument({ sections: { free: { type: 'free_section@1', settings: {}, blocks: { notice: before }, blockOrder: ['notice'] } }, order: ['free'] }, 'page', blocks, { featureOn: () => true, onSkip: skip => skipped.push(skip) })
    expect(skipped).toEqual([])
    expect(page.sections.free!.blocks!.notice!.settings).toEqual(THE_CASE.after.settings)
    // The same generator over what it wrote has nothing to add.
    expect(generated(update, written)).toEqual(written)
  })
})

describe('the steps the generator writes by itself', () => {
  it.each<[string, Change, unknown[]]>([
    ['a property gone, with nothing new', ({ props }) => ({ props: without(props, 'square') }), [{ do: 'drop', at: '/square' }]],
    ['a property gone, with something new of another kind', ({ props }) => ({ props: { ...without(props, 'square'), caption: props.label! } }), [{ do: 'drop', at: '/square' }]],
    ['a value gone', ({ props }) => ({ props: { ...props, size: choosing(props.size!, values => values.filter(value => value !== 'xs')) } }), [{ do: 'map', at: '/size', values: { xs: null } }]],
    ['a choice that is a switch now', ({ props }) => ({ props: { ...props, size: { ...props.square! } } }), [{ do: 'drop', at: '/size' }]],
    ['a part of the style gone', ({ themeSlots }) => ({ themeSlots: themeSlots.filter(part => part !== 'label') }), [{ do: 'drop', at: '/style/label' }]],
    ['something new alone', ({ props }) => ({ props: { ...props, brandNew: { ...props.square! }, size: choosing(props.size!, values => [...values, '9xl']) } }), []],
  ])('for %s', (_, change, steps) => {
    expect(addedTo('badge', updated({ Badge: change }))).toEqual(steps.length > 0 ? [steps] : [])
  })

  // Its form offers no default, so the value that is one now goes and the one that was joins. A node with no size is drawn another way, which a person has to say.
  it('leave out a value that is the default now, and ask what the nodes without one should look like', () => {
    expect(saved.elements.elements.timeline!.settings.size).not.toContain('md')
    expect(addedTo('timeline', updated({ Timeline: ({ props }) => ({ props: { ...props, size: { ...props.size!, default: 'xs' } } }) }))).toEqual([[
      { do: 'decide', at: '/size', was: 'md', is: 'xs' },
      { do: 'map', at: '/size', values: { xs: null } },
    ]])
  })

  it.each<[string, string, Change, unknown[]]>([
    ['a switch', 'decorative', ({ props }) => ({ props: { ...props, decorative: { ...props.decorative!, default: 'false' } } }), [{ do: 'decide', at: '/decorative', was: null, is: 'false' }]],
    ['a property renamed to one drawn otherwise', 'position', ({ props }) => ({ props: { ...without(props, 'position'), place: { ...props.position!, default: 'start' } } }), [
      { do: 'decide', at: '/position', between: ['/place'] },
      { do: 'decide', at: '/place', was: 'center', is: 'start' },
    ]],
  ])('ask about a changed default of %s', (_, setting, change, steps) => {
    expect(saved.elements.elements.separator!.settings).toHaveProperty(setting)
    expect(addedTo('separator', updated({ Separator: change }))).toEqual([steps])
  })

  it('build nothing on a changed default until it is said, and keep the look once it is', async () => {
    const update = updated({ Timeline: ({ props }) => ({ props: { ...props, size: { ...props.size!, default: 'xs' } } }) })
    const written = generated(update)
    const from = Object.keys(saved.upgrades.timeline ?? {}).length + 1

    await expect(blocksOf(written)).rejects.toThrow('defineBlock(timeline): /size left out was drawn md, and is drawn xs now')

    written.upgrades.timeline![from] = [{ do: 'set', at: '/size', value: 'md' }, written.upgrades.timeline![from]![1]!]
    const timeline = (await blocksOf(written)).get('timeline')!
    const settingsOf = (settings: Record<string, unknown>) => upgradeNode({ type: `timeline@${from}`, settings }, timeline, 'node').settings

    expect(settingsOf({})).toEqual({ size: 'md' })
    // Stored as the value that is the default now: left out, it is drawn as it was.
    expect(settingsOf({ size: 'xs' })).toEqual({})
    expect(settingsOf({ size: 'lg' })).toEqual({ size: 'lg' })
  })

  it('stand beside the ones there are, as the version after them', () => {
    const older: NuxtUiSaved = { ...saved, upgrades: { ...saved.upgrades, badge: { 1: [{ do: 'drop', at: '/older' }] } } }

    expect(generated(updated({ Badge: ({ props }) => ({ props: without(props, 'square') }) }), older).upgrades.badge).toEqual({ 1: [{ do: 'drop', at: '/older' }], 2: [{ do: 'drop', at: '/square' }] })
  })

  it('reach the items of a list, each a block of its own', () => {
    const change: Change = ({ items }) => ({ items: { ...items, TabsItem: without(items.TabsItem!, 'icon') } })
    expect(addedTo('tabs_item', updated({ Tabs: change }))).toEqual([[{ do: 'drop', at: '/icon' }]])
    expect(addedTo('tabs', updated({ Tabs: change }))).toEqual([])
  })

  it('stop at a loss no step mends', () => {
    expect(stopsOn(updated({ Card: ({ slots }) => ({ slots: slots.filter(slot => slot !== 'footer') }) }))).toEqual(['card has no place any more for what stores put in footer'])
    expect(stopsOn(updated({ Empty: ({ props }) => ({ props: { ...without(props, 'description'), caption: props.title! } }) }))).toEqual(['empty/description may be /caption now, which takes 200 characters, and stores have saved up to 2000'])
  })
})
