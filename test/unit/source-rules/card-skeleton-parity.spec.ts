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
 * the card's own picture ratio and rows. A skeleton with a pixel height of its
 * own was 670px beside a phone card that became 180 to 249px (#669), and 400 to
 * 461px beside a desktop card of 436 to 510px: the list jumped when the posts
 * arrived.
 */
describe('webside blog list skeletons', () => {
  const LISTS = [
    'Blog/Posts/List.vue',
    'Storefront/BlogCategory.vue',
    'Storefront/BlogAuthor.vue',
    'Storefront/BlogPost.vue',
  ].map(file => resolve(WEBSIDE_DESIGN, file))

  /** A block as tall as a card, in px: `h-[461px]`, or a spacing step from 50 (200px) up. */
  const cardHeight = (token: string) => {
    const arbitrary = /^h-\[(\d+)px\]$/.exec(token)
    if (arbitrary) return Number(arbitrary[1]) >= 200
    const step = /^h-(\d+)$/.exec(token)
    return step ? Number(step[1]) >= 50 : false
  }

  it.each(LISTS)('%s stands in for its cards with the shared block, not a height of its own', (file) => {
    const tags: string[] = []
    const cardHeights: string[] = []
    const given: string[] = []
    walkElements(sfcTemplate(file), (node) => {
      tags.push(node.tag)
      if (node.tag === 'USkeleton') cardHeights.push(...[...tokens(classesOf(node))].filter(cardHeight))
      // The shared block takes nothing: not a class, not a height.
      if (node.tag === 'WebsideBlogPostCardSkeleton') {
        for (const prop of node.props) {
          const isRepeat = prop.type === 7 && prop.name === 'for'
          const isKey = prop.type === 7 && prop.name === 'bind' && prop.arg && 'content' in prop.arg && prop.arg.content === 'key'
          if (!isRepeat && !isKey) given.push(prop.name)
        }
      }
    })

    expect(tags).toContain('WebsideBlogPostCardSkeleton')
    expect(cardHeights).toEqual([])
    expect(given).toEqual([])
  })
})

/**
 * The desktop skeleton is the desktop card's own layout, so what the card
 * reserves under its picture is the same numbers on both: the gap between the
 * picture and the body, the body's padding and gap, the title's `h-20` and
 * the row of buttons' `pt-5` and `min-h-13`.
 */
describe('webside desktop blog card / skeleton parity', () => {
  const DESKTOP = resolve(WEBSIDE_DESIGN, 'Blog/Post/Card/Desktop.vue')
  const SKELETON_FILE = resolve(WEBSIDE_DESIGN, 'Blog/Post/Card/Skeleton.vue')

  /** The skeleton's desktop block: its `v-else` root, after the phone's. */
  function desktopBlock() {
    const node = sfcTemplate(SKELETON_FILE)?.children.filter(isElement)
      .find(element => element.props.some(prop => prop.type === 7 && prop.name === 'else'))
    if (!node) throw new Error(`${SKELETON_FILE} has no v-else desktop block`)
    return node
  }

  it('reserves the gap between the picture and the body alike, on its root', () => {
    const gaps = (node: ReturnType<typeof root>) => [...tokens(classesOf(node))].filter(token => /^gap-/.test(token)).sort()
    const card = gaps(root(DESKTOP))
    expect(card.length).toBeGreaterThan(0)
    expect(gaps(desktopBlock())).toEqual(card)
  })

  /** The classes, by element, that carry any of the `wanted` spacing tokens. */
  function spacing(file: string, wanted: RegExp): string[] {
    const found: string[] = []
    walkElements(sfcTemplate(file), (node) => {
      const own = [...tokens(classesOf(node))].filter(token => wanted.test(token))
      if (own.length) found.push(own.sort().join(' '))
    })
    return found.sort()
  }

  it.each([
    ['the body padding and its gap', /^(p-4|gap-2)$/],
    ['the title row', /^h-20$/],
    ['the row of buttons', /^(pt-5|min-h-\d+|box-content)$/],
  ])('reserves %s alike', (_, wanted) => {
    const card = spacing(DESKTOP, wanted)
    expect(card.length).toBeGreaterThan(0)
    expect(spacing(SKELETON_FILE, wanted)).toEqual(card)
  })
})
