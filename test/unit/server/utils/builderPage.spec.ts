import { describe, expect, it, vi } from 'vitest'
import { dataSites } from '~~/shared/builder/data'
import type { BuilderDocument, BuilderNode } from '~~/shared/types/builder'
import { pageDocumentOf } from '~~/server/utils/builderPage'
import { realBlocks } from '~~/test/helpers/realBlocks'
import { createRequestEvent } from '~~/test/helpers/nitro'

vi.mock('#builder-blocks', async () => ({ default: (await import('~~/test/helpers/realBlocks')).realBlocks }))

const registry = new Map(realBlocks.map(block => [block.type, block]))
const button = (kind: string, target: object = { product: 5 }): BuilderNode => ({ type: 'button@1', settings: { label: 'Πάρε το', action: { kind, ...target } } })
const holding = (type: string, blocks: Record<string, BuilderNode>): BuilderNode => ({ type: `${type}@1`, settings: {}, blocks, blockOrder: Object.keys(blocks) })

/** A button in every place one can stand: a section's own, one beside it, one among its extras, a form's, a window's. */
const pageWith = (made: () => BuilderNode): BuilderDocument => {
  const sections = {
    band: holding('cta_banner', { own: made(), extras: holding('element_group', { more: made() }) }),
    media: holding('media_text', { own: made(), beside: made() }),
    free: holding('free_section', { form: holding('form', { press: made() }), window: holding('modal', { card: holding('card', { press: made() }) }) }),
  }
  return { sections, order: Object.keys(sections) }
}
const actionsIn = (node: BuilderNode): unknown[] => [...node.settings.action ? [node.settings.action] : [], ...Object.values(node.blocks ?? {}).flatMap(actionsIn)]
const drawnAs = (name: string, page: BuilderDocument) => pageDocumentOf(createRequestEvent(), name, page)

describe('pageDocumentOf', () => {
  it.each(['addToCart', 'addToFavourites'])('leaves no button of the checkout anything to do with %s, wherever it stands, and nothing to read for it', (kind) => {
    const page = drawnAs('checkout', pageWith(() => button(kind)))

    expect(Object.values(page.sections).flatMap(actionsIn)).toEqual(Array.from({ length: 6 }, () => ({ kind })))
    expect(dataSites(page, registry)).toEqual([])
  })

  it.each([
    ['checkout', button('openWindow', { window: 'window' })],
    ['checkout', button('copyCode', { promotion: 3 })],
    ['checkout-success', button('addToCart')],
    ['cart', button('addToCart')],
    ['summer-sale', button('addToFavourites')],
  ])('leaves the buttons of "%s" as they were saved: %j', (name, made) => {
    const page = pageWith(() => made)

    expect(drawnAs(name, page)).toEqual(page)
  })
})
