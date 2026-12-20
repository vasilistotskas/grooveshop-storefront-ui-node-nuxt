import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import WebsideBlogPostCardMobile from '~/components/variants/webside/Blog/Post/Card/Mobile.vue'
import { makeBlogPost } from '~~/test/fixtures/blog'
import { setTenant } from '~~/test/helpers/tenant'

describe('webside Blog/Post/Card/Mobile', () => {
  beforeEach(() => {
    setTenant()
  })

  const LikeStub = {
    props: ['blogPostId', 'likesCount'],
    emits: ['update'],
    template: '<button data-stub="like" :data-count="likesCount" @click="$emit(\'update\', { blogPostId, liked: true, likesCount: 9 })" />',
  }

  it('sets the like count to the server\'s count when the like button reports a like', async () => {
    const wrapper = await mountSuspended(WebsideBlogPostCardMobile, {
      props: { post: makeBlogPost({ id: 7, likesCount: 0 }) },
      global: { stubs: { ImgWithFallback: true, WebsideButtonBlogPostLike: LikeStub } },
      route: false,
    })
    expect(wrapper.get('[data-stub="like"]').attributes('data-count')).toBe('0')

    await wrapper.get('[data-stub="like"]').trigger('click')

    expect(wrapper.get('[data-stub="like"]').attributes('data-count')).toBe('9')
  })
})
