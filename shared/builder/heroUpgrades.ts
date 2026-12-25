import type { BlockUpgrade, BodyUpgrade, BuilderNode } from '../types/builder'
import { staticChildId } from './staticParts'

/**
 * Version 1 of a hero slide named its product `productId`, the id the
 * storefront looked up itself; version 2 states it as the record it is
 * (`product`, a data setting the page route resolves), so the setting no
 * longer says "id" about something the component receives as a product.
 */
export const upgradeHeroSlide: BodyUpgrade = ({ settings, ...body }) => {
  const { productId, ...kept } = settings
  return { ...body, settings: { ...kept, ...(productId !== undefined && { product: productId }) } }
}

/** The ids a flat list of artworks named, by position. */
const idsIn = (value: unknown): readonly unknown[] => Array.isArray(value) ? value : []

/**
 * Version 3 of the hero carousel could hold flat lists instead of slides: the
 * desk's `artworks`, a phone's own at the same positions in `mobileArtworks`,
 * and one `link` for them all. In version 4 each is a slide of its picture alone,
 * whose primary button holds the link and no label. Slides that show won over
 * the lists, so with any of them the lists go without a slide.
 *
 * A slide's id is derived from the carousel's (`staticChildId`), so an upgrade on
 * read draws the same markup on the server and in the browser; a number whose id
 * a hidden slide already has is passed over. Django's port:
 * `block_upgrades.py`.
 */
export const upgradeArtworksIntoSlides: BlockUpgrade = ({ settings, blocks, blockOrder, ...body }, { id }) => {
  const { artworks, mobileArtworks, link, ...kept } = settings
  const held = { ...(blocks && { blocks }), ...(blockOrder && { blockOrder }) }
  const desk = idsIn(artworks)
  const phone = idsIn(mobileArtworks)
  const count = Object.values(blocks ?? {}).some(slide => !slide.disabled) ? 0 : Math.max(desk.length, phone.length)
  if (count === 0) return { ...body, ...held, settings: kept }

  const slideIds: string[] = []
  for (let number = 1; slideIds.length < count; number++) {
    const slideId = staticChildId(id, `slide${number}`)
    if (!Object.hasOwn(blocks ?? {}, slideId)) slideIds.push(slideId)
  }
  const slides = slideIds.map((slideId, index): [string, BuilderNode] => {
    const parts: [string, BuilderNode][] = [
      [staticChildId(slideId, 'primaryButton'), { type: 'button@1', settings: link === undefined ? {} : { to: link } }],
      [staticChildId(slideId, 'secondaryButton'), { type: 'button@1', settings: {} }],
      [staticChildId(slideId, 'image'), {
        type: 'image@1',
        settings: {
          ...(desk[index] !== undefined && { image: desk[index] }),
          ...(phone[index] !== undefined && { mobileImage: phone[index] }),
        },
      }],
    ]
    return [slideId, { type: 'hero_slide@4', settings: {}, blocks: Object.fromEntries(parts), blockOrder: parts.map(([partId]) => partId) }]
  })
  return {
    ...body,
    settings: kept,
    blocks: { ...blocks, ...Object.fromEntries(slides) },
    blockOrder: [...(blockOrder ?? []), ...slides.map(([slideId]) => slideId)],
  }
}
