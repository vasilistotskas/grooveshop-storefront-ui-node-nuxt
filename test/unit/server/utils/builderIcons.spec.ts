import { icons as lucide } from '@iconify-json/lucide'
import { describe, expect, it } from 'vitest'
import { builderIconSets, resolveIcons } from '~~/server/utils/builderIcons'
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

  it('brings nothing for what the page does not draw', () => {
    expect(resolveIcons(pageOf({ type: 'badge@1', disabled: true, settings: { icon: 'i-lucide-cake' } }), registry).drawings).toEqual({})
  })
})
