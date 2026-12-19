import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Desktop from '~/components/variants/webside/Blog/Post/Card/Desktop.vue'
import Mobile from '~/components/variants/webside/Blog/Post/Card/Mobile.vue'
import Skeleton from '~/components/variants/webside/Blog/Post/Card/Skeleton.vue'
import { makeBlogPost } from '~~/test/fixtures/blog'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The block a list shows while its posts load holds the room of the card that
 * replaces it, so a list does not jump when the posts arrive (#669). A phone's
 * card is its picture, 16:10 up to its intrinsic width. A desktop's is its
 * picture (376:247) and the rows under it, and the block has the same ratio and
 * the same rows. Neither has a pixel height of its own.
 */
const device = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { mobile: ref(false) }
})
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

const post = makeBlogPost({ id: 7, slug: 'gan', mainImagePath: 'media/webside/uploads/blog/mah.avif' })

const ratioOf = (style: string | undefined) => /aspect-ratio: ([\d ]+\/ [\d ]+)/.exec(style ?? '')?.[1]

beforeEach(() => {
  setTenant()
  device.mobile.value = false
})

describe('webside blog card skeleton', () => {
  it('on a phone matches the picture ratio and width limit of the phone card', async () => {
    device.mobile.value = true
    const card = await mountSuspended(Mobile, { route: false, props: { post } })
    const skeleton = await mountSuspended(Skeleton, { route: false })

    const width = card.get('img').attributes('width')
    expect(width).toBe('576')
    expect(skeleton.element instanceof HTMLElement && skeleton.element.style.maxWidth).toBe(`${width}px`)
    // The card stops at its picture's width too, so what sits on the picture stays on it.
    expect(card.element instanceof HTMLElement && card.element.style.maxWidth).toBe(`${width}px`)
    expect(ratioOf(card.get('img').attributes('style'))).toBe('576 / 360')
    expect(ratioOf(skeleton.attributes('style'))).toBe('576 / 360')
    expect(skeleton.html()).not.toMatch(/\bh-\[\d+px\]/)
  })

  it('on a desktop has the picture ratio of the desktop card, over the rows the card has under it', async () => {
    const card = await mountSuspended(Desktop, { route: false, props: { post } })
    const skeleton = await mountSuspended(Skeleton, { route: false })

    const ratio = ratioOf(card.get('img').attributes('style'))
    expect(ratio).toBe('376 / 247')
    expect(ratioOf(skeleton.get('[style*="aspect-ratio"]').attributes('style'))).toBe(ratio)
    // The card's title is `h-20` and its buttons sit under `pt-5`.
    expect(card.get('h2').classes()).toContain('h-20')
    expect(skeleton.find('.h-20').exists()).toBe(true)
    expect(skeleton.find('.pt-5').exists()).toBe(true)
    expect(skeleton.html()).not.toMatch(/\bh-\[\d+px\]/)
  })

  // A post with likes or comments draws each count under its icon: the
  // icon's 24px, the 4px gap and the count's 24px line, 52px where an icon
  // alone is 24px. The card's row of buttons is that tall without counts
  // too (`min-h-13` on its content box, `pt-5` above it), and the block
  // reserves the same, so the list keeps its height whatever the posts'
  // counts. The classes are the contract here: happy-dom lays nothing out.
  it.each([
    ['without counts', { likesCount: 0, commentsCount: 0 }],
    ['with counts', { likesCount: 3, commentsCount: 2 }],
  ])('on a desktop reserves the row of buttons a post with counts needs, %s', async (_case, counts) => {
    const card = await mountSuspended(Desktop, { route: false, props: { post: makeBlogPost({ ...post, ...counts }) } })
    const skeleton = await mountSuspended(Skeleton, { route: false })
    const reserved = (classes: Iterable<string>) => [...classes].filter(token => /^(pt-|h-|min-h-|box-)/.test(token)).sort()

    const row = card.get('a[href$="#blog-post-comments"]').element.parentElement!

    expect(reserved(row.classList)).toEqual(['box-content', 'min-h-13', 'pt-5'])
    expect(reserved(skeleton.get('.pt-5').classes())).toEqual(reserved(row.classList))
  })
})
