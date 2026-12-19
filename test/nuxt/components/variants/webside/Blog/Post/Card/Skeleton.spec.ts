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
 * card is its picture, 16:10 at the width of the column. A desktop's is its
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
  it('on a phone has the picture ratio of the phone card, and no height of its own', async () => {
    device.mobile.value = true
    const card = await mountSuspended(Mobile, { route: false, props: { post } })
    const skeleton = await mountSuspended(Skeleton, { route: false })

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
})
