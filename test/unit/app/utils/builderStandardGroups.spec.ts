import { describe, expect, it } from 'vitest'
import { builderStandardGroup } from '~/utils/builderAnchor'
import { standardGroupWords } from '~/utils/builderStandardGroups'
import elLabels from '~/builder/labels/el.json'
import enLabels from '~/builder/labels/en.json'
import el from '~~/i18n/locales/el-GR.json'
import en from '~~/i18n/locales/en-US.json'
import { buildDesignCatalogue } from '~~/server/utils/builderCatalogue'
import { navigationItems } from '~~/shared/builder/navigation'
import { parseDocument } from '~~/shared/builder/document'
import { resolveLinks } from '~~/shared/builder/links'
import type { LinkTargets } from '~~/shared/types/builder'
import type { StoreFeatureName } from '~~/shared/utils/storeFeature'
import { blockedFeaturePaths, isFeaturePathBlocked } from '~~/shared/utils/gatedRoutes'
import { standardHeaderLinks } from '~~/shared/utils/standardHeader'
import { standardFooterColumns, standardFooterPath } from '~~/shared/utils/standardFooter'
import navbarSource from '~/components/Chrome/Navbar.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * A footer nobody saved is in the editor as nodes to edit, and what those
 * nodes draw is what the store's pages draw without them
 * (`useStandardFooter`): the same links, for whatever the store has on.
 */
const blocks = new Map(realBlocks.map(block => [block.type, block]))
const wordOf = (words: unknown, key: string) => key.split('.').reduce<unknown>((held, part) => (held as Record<string, unknown>)[part], words)
/** The words of a store that reworded none. */
const WORDS = standardGroupWords({}, text => text)
const footerOf = (design: string) => builderStandardGroup('footer', blocks, design, WORDS)
const DESIGNS = ['default', 'webside', 'ekfyseosfyteias']

describe('the standard header and footer in the editor', () => {
  it('has the words of the pages, in every language', () => {
    const keys = [...new Set(DESIGNS.flatMap(design => [
      ...standardFooterColumns(design).flatMap(({ label, links }) => [label, ...links.map(link => link.label)]),
      ...standardHeaderLinks(design).map(link => link.label),
    ]))].sort()
    // The header's own word for the loyalty programme, shorter than the page's name.
    const own = componentTexts(navbarSource, 'Navbar.vue')

    for (const [locale, labels, words] of [['el', elLabels, el], ['en', enLabels, en]] as const) {
      expect(labels.standardGroups).toEqual(Object.fromEntries(keys.map(key => [key, key === 'loyalty' ? own.t(key, {}, { locale }) : wordOf(words, key)])))
    }
  })

  it.each(DESIGNS)('is a document the build reads whole, translated node by node: %s', (design) => {
    const { draft, i18n } = footerOf(design)
    const skipped: unknown[] = []
    parseDocument(draft, 'group', blocks, { featureOn: () => true, onSkip: skip => skipped.push(skip) })

    expect(skipped).toEqual([])
    const menu = draft.sections.footer_menu!
    const ids = menu.blockOrder!.flatMap(id => [id, ...menu.blocks![id]!.blockOrder!])
    expect(new Set(ids).size).toBe(ids.length)
    expect(Object.keys(i18n)).toEqual(['en'])
    expect(Object.keys(i18n.en!).sort()).toEqual(ids.toSorted())
  })

  const off: StoreFeatureName[][] = [[], ['catalogue'], ['blog'], ['promotions', 'loyalty', 'giftCards', 'catalogue'], ['feedback', 'giftCards']]
  it.each(DESIGNS.flatMap(design => off.map(features => [design, features] as const)))('draws the links the pages of %s draw without it, with %j off', (design, features) => {
    const blocked = blockedFeaturePaths(storeWithFeatures(features))
    const targets: LinkTargets = { slugs: { product: new Map(), category: new Map(), blogPost: new Map(), blogCategory: new Map() }, published: { pages: new Set<string>(), contentPages: new Set(['terms', 'privacy', 'cookies']) }, blocked }
    const { footer } = navigationItems(resolveLinks(footerOf(design).draft, targets, blocks), blocks)
    const drawn = standardFooterColumns(design).map(({ links }, place) => ({ place, paths: links.map(standardFooterPath).filter(path => !isFeaturePathBlocked(path, blocked)) })).filter(({ paths }) => paths.length > 0)

    expect(footer!.map(({ children, place }, index) => ({ place: place ?? index, paths: children.map(({ to }) => to) }))).toEqual(drawn)
  })

  it.each(DESIGNS.flatMap(design => off.map(features => [design, features] as const)))('draws the links the header of %s draws without it, with %j off', (design, features) => {
    const blocked = blockedFeaturePaths(storeWithFeatures(features))
    const targets: LinkTargets = { slugs: { product: new Map(), category: new Map(), blogPost: new Map(), blogCategory: new Map() }, published: { pages: new Set(), contentPages: new Set() }, blocked }
    const { draft, i18n } = builderStandardGroup('header', blocks, design, WORDS)
    const { header } = navigationItems(resolveLinks(draft, targets, blocks), blocks)

    expect(header!.map(({ to }) => to)).toEqual(standardHeaderLinks(design).map(({ route }) => route).filter(route => !isFeaturePathBlocked(route, blocked)))
    expect(Object.keys(i18n.en ?? {})).toEqual(draft.sections.header_menu!.blockOrder ?? [])
  })

  it('is stored by Django without links or columns, which draws the same standard ones', () => {
    const alone = (type: string) => ({ sections: { [type]: { type: `${type}@1`, settings: {} } }, order: [type] })
    expect(buildDesignCatalogue(realBlocks, 'default')).toMatchObject({
      groupAnchors: { header: 'header_menu', footer: 'footer_menu' },
      groupDefaults: { header: alone('header_menu'), footer: alone('footer_menu') },
      groupAccepts: { header: ['free_section'], footer: ['free_section'] },
    })
  })
})
