import { describe, expect, it } from 'vitest'
import { parseDocument } from '~~/shared/builder/document'
import { sectionProps } from '~~/shared/builder/props'
import { upgradeNode } from '~~/shared/builder/upgrade'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * Version 1 of a hero slide named its product `productId`; version 2 states
 * it as the `product` the component receives. A slide that named none still
 * names none.
 */
const slide = realBlocks.find(definition => definition.type === 'hero_slide')!

const upgraded = (settings: Record<string, unknown>) => {
  const node = upgradeNode({ type: 'hero_slide@1', settings }, slide, 'node')
  return { node, parsed: slide.schema.safeParse(node.settings) }
}

describe('hero_carousel, from its flat pictures to slides', () => {
  const carousel = realBlocks.find(definition => definition.type === 'hero_carousel')!

  // Django refuses a node over its limit, and one refused document stops a store's whole run.
  it('fits the most a version 3 could hold: eight hidden slides and ten pictures', () => {
    const hidden = Object.fromEntries(Array.from({ length: 8 }, (_, index) => [`s${index}`, { type: 'hero_slide@4', settings: {}, disabled: true }]))
    const node = upgradeNode({ type: 'hero_carousel@3', settings: { artworks: Array.from({ length: 10 }, (_, index) => index + 1) }, blocks: hidden, blockOrder: Object.keys(hidden) }, carousel, 'hero')

    expect(node.blockOrder).toHaveLength(18)
    expect(carousel.limits.maxBlocks).toBe(18)
  })
})

describe('hero_slide, from version 1 to the current one', () => {
  it('names the product a slide shows as a product, moves its picture into its image part, and keeps the rest, which a store may translate', () => {
    const { node, parsed } = upgraded({ image: 1, heading: 'Φόρτιση', productId: 7 })

    expect(node.type).toBe('hero_slide@4')
    expect(node.settings).toEqual({ heading: 'Φόρτιση', product: 7 })
    expect(node.blocks?.['node-image']).toEqual({ type: 'image@1', settings: { image: 1 } })
    expect(parsed.success).toBe(true)
  })

  it('leaves a slide that named no product without one', () => {
    const { node, parsed } = upgraded({ image: 1 })

    expect(node.settings).toEqual({})
    expect(node.blocks?.['node-image']).toEqual({ type: 'image@1', settings: { image: 1 } })
    expect(parsed.success).toBe(true)
  })

  it('upgrades a slide inside a hero_carousel with the slide\'s own id and keeps its depth-3 parts', () => {
    const registry = new Map(realBlocks.map(block => [block.type, block]))
    const skipped: string[] = []
    const doc = parseDocument({
      sections: {
        hero: {
          type: 'hero_carousel@3',
          settings: {},
          blocks: {
            s1: {
              type: 'hero_slide@3',
              settings: { heading: 'Φόρτιση', image: 1, ctaText: 'Αγορά', ctaLink: { route: '/products' } },
            },
          },
          blockOrder: ['s1'],
        },
      },
      order: ['hero'],
    }, 'page', registry, { featureOn: () => true, onSkip: s => skipped.push(`${s.path} ${s.reason}`) })

    expect(skipped).toEqual([])
    expect(sectionProps(doc.sections.hero!, 'hero', registry)).toEqual({
      slides: [{
        heading: 'Φόρτιση',
        primaryButton: { nodeId: 's1-primaryButton', label: 'Αγορά', to: { route: '/products' } },
        secondaryButton: { nodeId: 's1-secondaryButton' },
        image: { nodeId: 's1-image', image: 1 },
        nodeId: 's1',
      }],
    })
  })
})
