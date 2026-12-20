import type { Component } from 'vue'
import { describe, it, expect, beforeEach } from 'vitest'
import { mountSuspended, mockComponent, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { resolve } from 'node:path'
import YAML from 'yaml'
import BlogPostCard from '~/components/Blog/Post/Card.vue'
import Desktop from '~/components/variants/webside/Blog/Post/Card/Desktop.vue'
import Mobile from '~/components/variants/webside/Blog/Post/Card/Mobile.vue'
import { makeBlogPost } from '~~/test/fixtures/blog'
import { REPO, parseSfc } from '~~/test/helpers/sourceText'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { componentTexts } from '~~/test/helpers/componentTexts'
import cardSource from '~/components/Blog/Post/Card.vue?raw'
import desktopSource from '~/components/variants/webside/Blog/Post/Card/Desktop.vue?raw'

/**
 * One post wherever posts are listed: the picture, its category, when
 * and how long, the title as the one link that stretches over the card,
 * and the like and comment controls above it as their own targets.
 */
mockNuxtImport('useRequestApi', () => () => async () => ({}))
mockComponent('ButtonBlogPostLike', {
  props: ['blogPostId', 'likesCount'],
  emits: ['update'],
  template: '<button data-stub="like" :data-count="likesCount" @click="$emit(\'update\', { blogPostId, liked: true, likesCount: 9 })" />',
})

const messages = YAML.parse(
  parseSfc(resolve(REPO, 'app/components/Blog/Post/Card.vue')).customBlocks.find(block => block.type === 'i18n')!.content,
).el

const mountCard = (props: Record<string, unknown> = {}) =>
  mountSuspended(BlogPostCard, { route: false, props: { post: makeBlogPost({ id: 7, slug: 'gan' }), ...props }, global: { stubs: { ImgWithFallback: true } } })

beforeEach(() => {
  setTenant()
  setTenantFeatures({ blogComments: true })
})

// Each card names its comment link with its own texts: the default card's
// `comments`, webside's desktop card its `comments.count`, and the
// mobile card the shared `comments.count`. With no comments it says only
// the shared `comments.label`.
const cards: [string, Component, (count: number) => string][] = [
  ['default', BlogPostCard, count => componentTexts(cardSource, 'Card.vue').t('comments', { count }, count)],
  ['webside desktop', Desktop, count => componentTexts(desktopSource, 'Desktop.vue').t('comments.count', { count }, count)],
  ['webside mobile', Mobile, count => useNuxtApp().$i18n.t('comments.count', { count }, count)],
]

describe.each(cards)('%s post card', (_, Card, countName) => {
  it('links to comments and only shows and announces positive counts', async () => {
    const none = useNuxtApp().$i18n.t('comments.label')
    for (const [commentsCount, label, name] of [[3, '3', countName(3)], [1, '1', countName(1)], [0, '', none]] as const) {
      const wrapper = await mountSuspended(Card, {
        route: false,
        props: { post: makeBlogPost({ id: 7, slug: 'gan', commentsCount }) },
        global: { stubs: { ImgWithFallback: true } },
      })
      const link = wrapper.get('a[href="/blog/post/7/gan#blog-post-comments"]')
      expect(link.text()).toBe(label)
      expect(link.attributes('aria-label')).toBe(name)
      expect(link.attributes('title')).toBe(name)
      wrapper.unmount()
    }
  })
})

// Webside's phone card is landscape 16:10, not the portrait 575x670 it was
// (#669): the size asked of Media Stream and the shape the layout holds.
describe('webside phone card picture', () => {
  const RATIO = 16 / 10

  it('asks Media Stream for 16:10 renditions and holds that shape before the image loads', async () => {
    const wrapper = await mountSuspended(Mobile, { route: false, props: { post: makeBlogPost({ id: 7, slug: 'gan', mainImagePath: 'media/webside/uploads/blog/mah.avif' }) } })
    const img = wrapper.get('img')

    expect(img.attributes('width')).toBe('576')
    expect(img.attributes('height')).toBe('360')
    expect(img.attributes('style')).toContain('aspect-ratio: 576 / 360')
    const candidates = img.attributes('srcset')!.split(', ').map((candidate) => {
      const [, width, height] = /\/(\d+)\/(\d+)\/cover\/[^ ]+ \d+w$/.exec(candidate)!
      return { width: Number(width), height: Number(height) }
    })
    expect(candidates.length).toBeGreaterThan(1)
    for (const { width, height } of candidates) expect(width / height).toBeCloseTo(RATIO, 1)
  })
})

describe('Blog/Post/Card', () => {
  it('links the title to the post, and nothing else on the card is that link', async () => {
    const wrapper = await mountCard()

    expect(wrapper.get('h2 a').attributes('href')).toBe('/blog/post/7/gan')
    expect(wrapper.get('h2 a').text()).toBe('Άρθρο 7')
  })

  it('takes the heading level the page outline needs', async () => {
    const wrapper = await mountCard({ headingLevel: 'h3' })

    expect(wrapper.find('h2').exists()).toBe(false)
    expect(wrapper.get('h3 a').text()).toBe('Άρθρο 7')
  })

  it('renders as the element the list asks for', async () => {
    const wrapper = await mountCard({ as: 'div' })

    expect(wrapper.element.tagName).toBe('DIV')
  })

  it('names the category when the list knows it, and shows none when it does not', async () => {
    const named = await mountCard({ categoryName: 'Οδηγοί αγοράς' })
    const unnamed = await mountCard()

    expect(named.findComponent({ name: 'UBadge' }).text()).toBe('Οδηγοί αγοράς')
    expect(unnamed.findComponent({ name: 'UBadge' }).exists()).toBe(false)
  })

  it('says when it was published and how long it takes to read', async () => {
    const wrapper = await mountCard({ post: makeBlogPost({ id: 7, slug: 'gan', publishedAt: '2026-09-12T10:00:00Z', readingTime: 6 }) })

    expect(wrapper.get('time').attributes('datetime')).toBe('2026-09-12T10:00:00.000Z')
    expect(wrapper.text()).toContain(messages.reading_time.split(' | ')[1].replace('{minutes}', '6'))
  })

  it('leaves the date and the reading time out when the post has neither', async () => {
    const wrapper = await mountCard({ post: makeBlogPost({ id: 7, slug: 'gan', publishedAt: null, readingTime: 0 }) })

    expect(wrapper.find('time').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('λεπτά')
  })

  it('has no comment link when the store switched comments off', async () => {
    setTenantFeatures({ blogComments: false })

    const wrapper = await mountCard()

    expect(wrapper.find('a[href$="#blog-post-comments"]').exists()).toBe(false)
  })

  it('sets the like count to the server\'s count when the like button reports a like', async () => {
    const wrapper = await mountCard({ post: makeBlogPost({ id: 7, slug: 'gan', likesCount: 4 }) })
    expect(wrapper.get('[data-stub="like"]').attributes('data-count')).toBe('4')

    await wrapper.get('[data-stub="like"]').trigger('click')

    expect(wrapper.get('[data-stub="like"]').attributes('data-count')).toBe('9')
  })
})
