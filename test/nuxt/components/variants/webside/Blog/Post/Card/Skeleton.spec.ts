import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Mobile from '~/components/variants/webside/Blog/Post/Card/Mobile.vue'
import Skeleton from '~/components/variants/webside/Blog/Post/Card/Skeleton.vue'
import { makeBlogPost } from '~~/test/fixtures/blog'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The block a list shows while its posts load holds the room of the card that
 * replaces it. On a phone the card is its picture, 16:10 at the width of the
 * column, so the block must have that same ratio: with a fixed height of its
 * own (461px, 670px) a phone's list jumped when the posts arrived (#669).
 */
const device = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { mobile: ref(false) }
})
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

const mountSkeleton = () => mountSuspended(Skeleton, { route: false, props: { desktopClass: 'h-[461px]' } })

beforeEach(() => {
  setTenant()
  device.mobile.value = false
})

describe('webside blog card skeleton', () => {
  it('on a phone has the picture ratio of the phone card, and no height of its own', async () => {
    device.mobile.value = true
    const card = await mountSuspended(Mobile, {
      route: false,
      props: { post: makeBlogPost({ id: 7, slug: 'gan', mainImagePath: 'media/webside/uploads/blog/mah.avif' }) },
    })
    const skeleton = await mountSkeleton()

    expect(card.get('img').attributes('style')).toContain('aspect-ratio: 576 / 360')
    expect(skeleton.attributes('style')).toContain('aspect-ratio: 576 / 360')
    expect(skeleton.classes()).not.toContain('h-[461px]')
  })

  it('on a desktop keeps the height the list gives it', async () => {
    const skeleton = await mountSkeleton()

    expect(skeleton.classes()).toContain('h-[461px]')
    expect(skeleton.attributes('style') ?? '').not.toContain('aspect-ratio')
  })
})
