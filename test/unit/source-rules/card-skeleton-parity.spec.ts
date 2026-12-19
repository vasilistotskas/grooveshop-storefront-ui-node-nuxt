import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  COMPONENTS,
  boundAttribute,
  callsIn,
  classesOf,
  isElement,
  propertyOf,
  sfcTemplate,
  staticText,
  walkElements,
  WEBSIDE_DESIGN,
} from '../../helpers/sourceText'

/**
 * The product skeleton and the product card must reserve the SAME
 * space.
 *
 * When they drift the grid jumps the moment the products arrive —
 * every card below the fold moves, which is the layout shift the
 * skeleton was added to prevent. The two files are compared as parsed
 * templates rather than mounted because the question is about the
 * classes they declare, and mounting the card needs a session, a cart
 * and a pricing registry to answer it. The skeleton's own rendering is
 * `test/nuxt/components/Product/CardSkeleton.spec.ts`.
 */
const CARD = resolve(COMPONENTS, 'Product/Card.vue')
const SKELETON = resolve(COMPONENTS, 'Product/CardSkeleton.vue')

const tokens = (classes: string) => new Set(classes.split(/[\s'"`]+/).filter(Boolean))

function root(file: string) {
  const node = sfcTemplate(file)?.children.find(isElement)
  if (!node) throw new Error(`${file} has no root element`)
  return node
}

/** Every `aspect-*` class in the template, in order. */
function aspects(file: string): string[] {
  const out: string[] = []
  walkElements(sfcTemplate(file), (node) => {
    for (const token of tokens(classesOf(node))) if (/^aspect-/.test(token)) out.push(token)
  })
  return out
}

/** The literal default of the `as` prop in `defineProps({ … })`. */
function asDefault(file: string): string | undefined {
  const [props] = callsIn(file, /^defineProps$/)
  return staticText(propertyOf(propertyOf(props?.call.arguments[0], 'as'), 'default'))
}

describe('product card / skeleton parity', () => {
  it('reserves the same image aspect ratio, in one place each', () => {
    // Exactly one each: a second aspect box would make "the" image
    // ratio ambiguous, so the comparison would silently pick one.
    const card = aspects(CARD)
    expect(card).toHaveLength(1)
    expect(aspects(SKELETON)).toEqual(card)
  })

  it('draws the photograph on the same tile', () => {
    // The tile IS the card's frame — rounded and sunken around the
    // photograph, with nothing boxed around the text below. A skeleton
    // with a different tile is a different card in a row of cards.
    const tile = (file: string) => {
      let found: Set<string> | undefined
      walkElements(sfcTemplate(file), (node) => {
        const classes = tokens(classesOf(node))
        if (!found && [...classes].some(token => /^aspect-/.test(token))) found = classes
      })
      if (!found) throw new Error(`${file} has no image tile`)
      return [...found].filter(token => /^(rounded|bg-|aspect-)/.test(token)).sort()
    }
    expect(tile(SKELETON)).toEqual(tile(CARD))
    expect(tile(CARD)).toContain('bg-elevated')
  })

  it('spaces the tile and the rows alike on its root element', () => {
    const gaps = (file: string) => [...tokens(classesOf(root(file)))].filter(token => /gap-/.test(token)).sort()
    expect(gaps(SKELETON)).toEqual(gaps(CARD))
  })

  it('renders as the same element by default, and follows it out of a list', () => {
    for (const file of [CARD, SKELETON]) {
      expect(root(file).tag).toBe('component')
      expect(boundAttribute(root(file), 'is')).toBe('as')
    }
    expect(asDefault(CARD)).toBe('li')
    expect(asDefault(SKELETON)).toBe(asDefault(CARD))
  })
})

/**
 * Webside's blog lists draw one of two cards, a phone's or a desktop's. The
 * block they show while the posts load must be the shared one, which follows
 * the phone card's own picture ratio. A skeleton with a pixel height of its
 * own was 670px beside a phone card that became 180 to 249px (#669), and the
 * list jumped when the posts arrived.
 */
describe('webside blog list skeletons', () => {
  const LISTS = [
    'Blog/Posts/List.vue',
    'Storefront/BlogCategory.vue',
    'Storefront/BlogAuthor.vue',
    'Storefront/BlogPost.vue',
  ].map(file => resolve(WEBSIDE_DESIGN, file))

  it.each(LISTS)('%s stands in for its cards with the shared block, not a fixed height', (file) => {
    const tags: string[] = []
    const fixedHeights: string[] = []
    walkElements(sfcTemplate(file), (node) => {
      tags.push(node.tag)
      const fixed = [...tokens(classesOf(node))].filter(token => /^h-\[\d+px\]$/.test(token))
      if (node.tag === 'USkeleton' && fixed.length) fixedHeights.push(...fixed)
    })

    expect(tags).toContain('WebsideBlogPostCardSkeleton')
    expect(fixedHeights).toEqual([])
  })
})
