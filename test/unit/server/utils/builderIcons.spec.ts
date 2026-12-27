import { icons as lucide } from '@iconify-json/lucide'
import { describe, expect, it } from 'vitest'
import { builderFormerIcons, builderIconSets, resolveIcons } from '~~/server/utils/builderIcons'
import { BUILDER_ICONS, BUILDER_ICON_PATTERN } from '~~/shared/builder/icons'
import type { BuilderDocument, BuilderNode } from '~~/shared/types/builder'
import { log } from '~~/test/helpers/nitro'
import { realBlocks } from '~~/test/helpers/realBlocks'

/** The names an icon setting may hold, and what a page is given to draw the ones it has. */
const registry = new Map(realBlocks.map(block => [block.type, block]))

const pageOf = (...nodes: BuilderNode[]): BuilderDocument => ({
  sections: { free: { type: 'free_section@1', settings: {}, blocks: Object.fromEntries(nodes.map((node, at) => [`n${at}`, node])), blockOrder: nodes.map((_, at) => `n${at}`) } },
  order: ['free'],
})
const settingsOf = (document: BuilderDocument) => Object.values(document.sections.free!.blocks!).map(({ settings }) => settings)

describe('builderIconSets', () => {
  it('lists the whole of the builder\'s set, its retired and its older names too, so an update takes no icon off a saved page', () => {
    const { lucide: names } = builderIconSets
    expect(names).toEqual([...Object.keys(lucide.icons), ...Object.keys(lucide.aliases!)].toSorted())
    expect(names!.length).toBeGreaterThan(2000)
    // A retired one, and an older name of another.
    expect(names).toEqual(expect.arrayContaining(['chrome', 'home']))
  })

  it('lists of the other sets the icons the stores use', () => {
    const others = BUILDER_ICONS.filter(icon => !icon.startsWith('i-lucide-'))
    expect(Object.entries(builderIconSets).flatMap(([set, names]) => set === 'lucide' ? [] : names.map(name => `i-${set}-${name}`))).toEqual(others)
  })

  it('lists no name an icon setting would refuse', () => {
    const names = Object.entries(builderIconSets).flatMap(([set, own]) => own.map(name => `i-${set}-${name}`))
    expect(names.filter(name => !BUILDER_ICON_PATTERN.test(name) || name.length > 64)).toEqual([])
  })
})

describe('builderFormerIcons', () => {
  const former = builderFormerIcons.lucide!

  it('says of an older name which icon it stands for, and of a retired one that there is none', () => {
    expect(former).toMatchObject({ stars: 'sparkles', home: 'house', facebook: null })
    expect(former).not.toHaveProperty('sparkles')
  })

  it('has every older and every retired name of the set and no other, all of them names a setting may hold', () => {
    const retired = Object.keys(lucide.icons).filter(name => lucide.icons[name]!.hidden)
    expect(Object.keys(former)).toEqual([...Object.keys(lucide.aliases!), ...retired].toSorted())
    expect(retired.length).toBeGreaterThan(0)
    expect(Object.keys(former).filter(name => !builderIconSets.lucide!.includes(name))).toEqual([])
  })

  it('names in place of an older one an icon the set still offers', () => {
    expect(Object.values(former).filter(name => name !== null && (!Object.hasOwn(lucide.icons, name) || lucide.icons[name]!.hidden))).toEqual([])
  })
})

describe('resolveIcons', () => {
  it('gives the drawing of each icon the app does not hold, wherever a node has it, once', () => {
    const { document, drawings } = resolveIcons(pageOf(
      { type: 'button@1', settings: { label: 'Τούρτες', icon: 'i-lucide-cake', trailingIcon: 'i-lucide-cake' } },
      { type: 'avatar@1', settings: { icon: 'i-lucide-croissant' } },
      { type: 'user@1', settings: { name: 'Άννα', avatar: { icon: 'i-lucide-home' } } },
    ), registry)

    expect(drawings).toEqual({
      'lucide:cake': { body: lucide.icons.cake!.body, width: 24, height: 24 },
      'lucide:croissant': { body: lucide.icons.croissant!.body, width: 24, height: 24 },
      // An older name draws the icon that took its place.
      'lucide:home': { body: lucide.icons.house!.body, width: 24, height: 24 },
    })
    expect(settingsOf(document)[0]).toEqual({ label: 'Τούρτες', icon: 'i-lucide-cake', trailingIcon: 'i-lucide-cake' })
  })

  it('gives an icon the box it was drawn in, where that is not the set\'s', () => {
    expect(resolveIcons(pageOf({ type: 'badge@1', settings: { icon: 'i-lucide-search-large' } }), registry).drawings)
      .toEqual({ 'lucide:search-large': { body: lucide.icons['search-large']!.body, width: 32, height: 32 } })
  })

  it('gives nothing for a page with the usual icons alone, or with none', () => {
    const page = pageOf(...BUILDER_ICONS.map(icon => ({ type: 'badge@1', settings: { icon } })), { type: 'badge@1', settings: { label: 'Νέο' } })

    const { document, drawings } = resolveIcons(page, registry)

    expect(drawings).toEqual({})
    expect(document).toEqual(page)
  })

  it('takes a name no set has out of its node, which stays, and says so in the log', () => {
    const { document, drawings } = resolveIcons(pageOf(
      { type: 'badge@1', settings: { label: 'Νέο', icon: 'i-lucide-no-such-icon' } },
      { type: 'badge@1', settings: { label: 'Παλιό', icon: 'i-heroicons-no-such-icon' } },
      { type: 'badge@1', settings: { label: 'Άλλο', icon: 'i-lucide-constructor' } },
    ), registry)

    expect(settingsOf(document)).toEqual([{ label: 'Νέο' }, { label: 'Παλιό' }, { label: 'Άλλο' }])
    expect(drawings).toEqual({})
    expect(log.warn).toHaveBeenCalledTimes(3)
    expect(log.warn).toHaveBeenCalledWith({ tag: 'builder', message: 'unknown icon', node: 'n0', setting: '/icon', icon: 'i-lucide-no-such-icon' })
  })

  // A trust badge needs a mark: with no picture, an unknown name was its only one.
  it('leaves no block in a state its own rule refuses', () => {
    const withIcons = realBlocks.filter(({ icons }) => icons.length > 0)
    const broken = withIcons.flatMap((definition) => {
      const icons = Object.fromEntries(definition.icons.filter(pointer => pointer.lastIndexOf('/') === 0).map(pointer => [pointer.slice(1), 'i-lucide-no-such-icon']))
      const valid = { ...definition.presets?.[0]?.settings, label: 'Visa', heading: 'Τίτλος', title: 'Τίτλος', text: 'Κ', to: { route: '/' } }
      const stored = Object.fromEntries(Object.entries({ ...valid, ...icons }).filter(([setting]) => setting in definition.schema.shape))
      if (!definition.schema.safeParse(stored).success) return [`${definition.type}: the test's own settings are refused`]
      const { document } = resolveIcons(pageOf({ type: `${definition.type}@${definition.version}`, settings: stored }), registry)
      return definition.schema.safeParse(settingsOf(document)[0]).success ? [] : [definition.type]
    })

    expect(withIcons.length).toBeGreaterThan(10)
    expect(broken).toEqual([])
    const { document } = resolveIcons(pageOf({ type: 'trust_badge@3', settings: { kind: 'payment', label: 'Visa', icon: 'i-lucide-no-such-icon' } }), registry)
    expect(settingsOf(document)).toEqual([{ kind: 'payment', label: 'Visa', icon: 'i-lucide-shield-check' }])
  })

  it('brings nothing for what the page does not draw', () => {
    expect(resolveIcons(pageOf({ type: 'badge@1', disabled: true, settings: { icon: 'i-lucide-cake' } }), registry).drawings).toEqual({})
  })
})
