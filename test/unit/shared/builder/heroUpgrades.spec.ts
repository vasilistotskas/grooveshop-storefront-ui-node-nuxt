import { describe, expect, it } from 'vitest'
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

describe('hero_slide, from version 1 to the current one', () => {
  it('names the product a slide shows as a product, and keeps the rest, which a store may translate', () => {
    const { node, parsed } = upgraded({ image: 1, heading: 'Φόρτιση', productId: 7 })

    expect(node.type).toBe('hero_slide@3')
    expect(node.settings).toEqual({ image: 1, heading: 'Φόρτιση', product: 7 })
    expect(parsed.success).toBe(true)
  })

  it('leaves a slide that named no product without one', () => {
    const { node, parsed } = upgraded({ image: 1 })

    expect(node.settings).toEqual({ image: 1 })
    expect(parsed.success).toBe(true)
  })
})
