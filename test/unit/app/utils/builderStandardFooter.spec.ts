import { describe, expect, it } from 'vitest'
import { builderStandardPage } from '~/utils/builderAnchor'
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
import { standardFooterColumns, standardFooterPath } from '~~/shared/utils/standardFooter'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * A footer nobody saved is in the editor as nodes to edit, and what those
 * nodes draw is what the store's pages draw without them
 * (`useStandardFooter`): the same links, for whatever the store has on.
 */
const blocks = new Map(realBlocks.map(block => [block.type, block]))
const wordOf = (words: unknown, key: string) => key.split('.').reduce<unknown>((held, part) => (held as Record<string, unknown>)[part], words)
const footerOf = (design: string) => builderStandardPage('group:footer', blocks, design)!
const DESIGNS = ['default', 'webside', 'ekfyseosfyteias']

describe('the standard footer in the editor', () => {
  it('has the words of the pages, in every language', () => {
    const keys = [...new Set(DESIGNS.flatMap(design => standardFooterColumns(design).flatMap(({ label, links }) => [label, ...links.map(link => link.label)])))].sort()

    for (const [labels, words] of [[elLabels, el], [enLabels, en]] as const) {
      expect(labels.standardFooter).toEqual(Object.fromEntries(keys.map(key => [key, wordOf(words, key)])))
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

  it('is stored by Django without columns, which draws the same standard links', () => {
    expect(buildDesignCatalogue(realBlocks, 'default')).toMatchObject({
      groupAnchors: { footer: 'footer_menu' },
      groupDefaults: { footer: { sections: { footer_menu: { type: 'footer_menu@1', settings: {} } }, order: ['footer_menu'] } },
      groupAccepts: { footer: ['free_section'] },
    })
  })
})
