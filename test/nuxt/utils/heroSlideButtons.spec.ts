import { describe, expect, it } from 'vitest'
import { makeProductCard } from '~~/test/fixtures/product'

/** A slide of a picture alone lends its first button's link to the picture; no other button can be a picture's. */
describe('a slide whose button acts on the page', () => {
  const product = { status: 'ok' as const, value: makeProductCard({ id: 5 }) }

  it.each([
    ['a link without words', { to: '/products' }, false],
    ['an action without words', { action: { kind: 'addToCart', product } }, true],
    ['an action with nothing to act on', { label: 'Πάρε το', action: { kind: 'addToCart', product: { status: 'missing' } } }, false],
  ] as const)('%s: a card of its own is %s', (_, primaryButton, card) => {
    expect(heroSlideHasCopy({ primaryButton: primaryButton as ButtonElementProps })).toBe(card)
    expect(heroSlidesArePictures([{ primaryButton: primaryButton as ButtonElementProps }])).toBe(!card)
  })

  it('counts a second button that acts', () => {
    expect(heroSlideHasCopy({ secondaryButton: { action: { kind: 'addToFavourites', product } } })).toBe(true)
  })
})
