import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import WebsideBlogPostCardDesktop from '~/components/variants/webside/Blog/Post/Card/Desktop.vue'
import { makeBlogPost } from '~~/test/fixtures/blog'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The webside desktop card puts the WHOLE title in the page, for crawlers
 * and screen readers, and lets CSS cut it to two lines. Its markup is pinned
 * by `test/nuxt/variants/webside/design-render.spec.ts`.
 */
describe('webside Blog/Post/Card/Desktop', () => {
  beforeEach(() => {
    setTenant()
  })

  const LONG_TITLE = 'Πώς να διαλέξετε το σωστό powerbank για τα ταξίδια σας το καλοκαίρι'

  const LikeStub = {
    props: ['blogPostId', 'likesCount'],
    emits: ['update'],
    template: '<button data-stub="like" :data-count="likesCount" @click="$emit(\'update\', { blogPostId, liked: true, likesCount: 9 })" />',
  }

  it('renders a long title whole, and clamps it with CSS', async () => {
    const wrapper = await mountSuspended(WebsideBlogPostCardDesktop, {
      props: { post: makeBlogPost({ id: 7, translations: { el: { title: LONG_TITLE, subtitle: '' } } }) },
      global: { stubs: { ImgWithFallback: true, ButtonBlogPostLike: true } },
      route: false,
    })

    const link = wrapper.get('h2 a')
    expect(link.text()).toBe(LONG_TITLE)
    expect(link.attributes('aria-label')).toBe(LONG_TITLE)
    // The class is the contract: it is what stops the full title from
    // growing the card.
    expect(link.classes()).toContain('line-clamp-2')
  })

  it('sets the like count to the server\'s count when the like button reports a like', async () => {
    const wrapper = await mountSuspended(WebsideBlogPostCardDesktop, {
      props: { post: makeBlogPost({ id: 7, likesCount: 0 }) },
      global: { stubs: { ImgWithFallback: true, WebsideButtonBlogPostLike: LikeStub } },
      route: false,
    })
    expect(wrapper.get('[data-stub="like"]').attributes('data-count')).toBe('0')

    await wrapper.get('[data-stub="like"]').trigger('click')

    expect(wrapper.get('[data-stub="like"]').attributes('data-count')).toBe('9')
  })
})
