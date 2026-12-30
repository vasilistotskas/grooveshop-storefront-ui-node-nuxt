import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { Ref } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import BlogPost from '~/components/variants/ekfyseosfyteias/Storefront/BlogPost.vue'
import { FIXTURE_TIMESTAMP, fixtureUuid } from '~~/test/fixtures/product'
import { makeBlogAuthor, makeBlogPost } from '~~/test/fixtures/blog'
import { setTenant } from '~~/test/helpers/tenant'
import { createViewportMock } from '~~/test/helpers/intersection'

/**
 * One activity of the co-op's «Δράσεις». The data and the head are the
 * platform post's (`useBlogPostPage`, covered with it); what is worth
 * pinning here is the drawing: the trail, the title and the lead, the
 * body, and the sage band at the foot with the way back and the related
 * activity, and the share controls every store's post has. No comments or likes.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const { trackBlogRead } = vi.hoisted(() => ({ trackBlogRead: vi.fn() }))
mockNuxtImport('useMetaPixel', () => () => ({ trackBlogRead }))
const { reportReading } = vi.hoisted(() => ({ reportReading: vi.fn() }))
mockNuxtImport('useReadingStreak', () => () => ({ report: reportReading }))
const sharing = vi.hoisted(() => ({ supported: false, share: vi.fn() }))
mockNuxtImport('useShare', () => () => ({ isSupported: sharing.supported, share: sharing.share }))
const viewport = createViewportMock()

const { route } = vi.hoisted(() => ({ route: { params: { id: '7', slug: 'to-rozo-chorafi' } } }))
mockNuxtImport('useRoute', () => () => ({
  params: route.params,
  query: {},
  path: `/blog/post/${route.params.id}/${route.params.slug}`,
  fullPath: `/blog/post/${route.params.id}/${route.params.slug}`,
  name: 'blog-post-id-slug___el',
  hash: '',
  matched: [],
  meta: {},
}))

/** What the page hands the schema as its breadcrumb. */
const { breadcrumbInputs } = vi.hoisted(() => ({ breadcrumbInputs: [] as unknown[] }))
mockNuxtImport('defineBreadcrumb', () => (input: unknown) => {
  breadcrumbInputs.push(input)
  return input
})

/** The component's own `<i18n>` copy (el), which the global `$i18n` cannot reach. */
const COPY = { home: 'Αρχική', activities: 'Δράσεις', back: 'Πίσω', allActivities: 'Όλες οι δράσεις', related: 'Σχετική δράση' }

const BODY = '<p>Συμμετείχε και η ΚοινΣΕπ μας.</p><blockquote><p>Η εκδήλωση «γλύκανε» τα βλέμματά μας.</p></blockquote>'

/** The fields of a `BlogPostDetail` the page reads. */
const POST = {
  id: 7,
  uuid: fixtureUuid(9, 7),
  slug: 'to-rozo-chorafi',
  translations: { el: { title: 'Το ροζ χωράφι', subtitle: 'Ανθισμένες ροδακινιές στην Ημαθία.', body: BODY } },
  author: makeBlogAuthor({ id: 3 }),
  category: { id: 2, uuid: fixtureUuid(9, 2), slug: 'expo', translations: { el: { name: 'Εκθέσεις & γεύσεις' } } },
  tags: [],
  viewCount: 0,
  likesCount: 0,
  commentsCount: 0,
  tagsCount: 0,
  isPublished: true,
  publishedAt: '2026-03-22T10:00:00+02:00',
  createdAt: FIXTURE_TIMESTAMP,
  updatedAt: FIXTURE_TIMESTAMP,
  mainImagePath: 'https://assets.example.test/post-7.jpg',
  videos: [],
  embeddedVideos: [],
  level: null,
  series: null,
  quiz: [],
}

const RELATED = makeBlogPost({
  id: 8,
  mainImagePath: 'https://assets.example.test/post-8.jpg',
  translations: { el: { title: 'Γαστρονομικές διαδρομές στα Γιάννενα', subtitle: '' } },
})

function serve(post: Record<string, unknown> = POST, related: unknown[] = [RELATED]) {
  const empty = { count: 0, next: null, previous: null, results: [] }
  api.routes({
    '/api/blog/posts/7': post,
    '/api/blog/categories/2': POST.category,
    '/api/blog/posts/7/related-posts': related,
    '/api/*': empty,
  })
}

async function mountPost() {
  const wrapper = await mountSuspended(BlogPost, { route: false, props: { postId: 7 } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  viewport.reset()
  vi.stubGlobal('IntersectionObserver', viewport.Observer)
  breadcrumbInputs.length = 0
  clearNuxtData()
  setTenant({ blogEnabled: true })
  serve()
})

describe('ekfyseosfyteias Storefront/BlogPost', () => {
  it('trails Αρχική / Δράσεις, then the post as the current page', async () => {
    const wrapper = await mountPost()

    const trail = wrapper.get('nav[aria-label="Διαδρομή"]')
    expect(trail.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([
      [COPY.home, '/'],
      [COPY.activities, '/blog'],
    ])
    expect(trail.get('[aria-current="page"]').text()).toBe('Το ροζ χωράφι')
  })

  it('gives the schema the trail it draws, the post as the canonical page', async () => {
    await mountPost()

    const input = breadcrumbInputs.at(-1) as Ref<{ itemListElement: { name: string, item: string }[] }>
    expect(input.value.itemListElement).toEqual([
      { name: COPY.home, item: '/' },
      { name: COPY.activities, item: '/blog' },
      { name: 'Το ροζ χωράφι', item: `${useSiteConfig().url}/blog/post/7/to-rozo-chorafi` },
    ])
  })

  it('sets the title as the one h1, with the subtitle as its lead', async () => {
    const wrapper = await mountPost()

    expect(wrapper.findAll('h1').map(h => h.text())).toEqual(['Το ροζ χωράφι'])
    expect(wrapper.get('header').text()).toContain('Ανθισμένες ροδακινιές στην Ημαθία.')
  })

  it('names the category and the publish date in a time element', async () => {
    const wrapper = await mountPost()

    expect(wrapper.get('header').text()).toContain('Εκθέσεις & γεύσεις')
    const time = wrapper.get('header time')
    expect(time.text()).toBe('22 Μαρτίου 2026')
    expect(time.attributes('datetime')).toContain('2026-03-22')
    // As text (the page's Markdown copy), a space apart, not glued by the flex gap.
    expect(time.element.parentElement!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Εκθέσεις & γεύσεις 22 Μαρτίου 2026')
  })

  it('draws the main photograph beside the title, described by it', async () => {
    const wrapper = await mountPost()

    expect(wrapper.get('header img').attributes('alt')).toBe('Το ροζ χωράφι')
  })

  it('draws no photograph for a post without one', async () => {
    serve({ ...POST, mainImagePath: '' })

    const wrapper = await mountPost()

    expect(wrapper.find('header img').exists()).toBe(false)
  })

  it('renders the editor\'s body', async () => {
    const wrapper = await mountPost()

    await vi.waitFor(() => expect(wrapper.text()).toContain('Συμμετείχε και η ΚοινΣΕπ μας.'))
    expect(wrapper.get('blockquote').text()).toBe('Η εκδήλωση «γλύκανε» τα βλέμματά μας.')
  })

  it('ends with the way back to all activities and the first related activity', async () => {
    const wrapper = await mountPost()

    const more = wrapper.get('nav[aria-label="Περισσότερες δράσεις"]')
    const [back, related] = more.findAll('a')
    expect(back!.attributes('href')).toBe('/blog')
    expect(back!.text()).toBe(`${COPY.back}${COPY.allActivities}`)
    expect(related!.attributes('href')).toBe('/blog/post/8/post-8')
    expect(related!.text()).toBe(`${COPY.related}Γαστρονομικές διαδρομές στα Γιάννενα`)
  })

  it('offers only the way back when the post has no related activity', async () => {
    serve(POST, [])

    const wrapper = await mountPost()

    const links = wrapper.get('nav[aria-label="Περισσότερες δράσεις"]').findAll('a')
    expect(links.map(link => link.attributes('href'))).toEqual(['/blog'])
  })

  it('has no like or comment controls: its one button is the native share', async () => {
    sharing.supported = true
    const wrapper = await mountPost()

    expect(wrapper.findAll('button').map(button => button.attributes('title'))).toEqual([useNuxtApp().$i18n.t('share')])
  })

  it('offers the two share links only without native sharing', async () => {
    const links = 'a[href^="https://wa.me/"], a[href^="viber://"]'
    for (const supported of [true, false]) {
      sharing.supported = supported
      const wrapper = await mountPost()
      const native = wrapper.findAll('button').filter(button => button.attributes('title') === useNuxtApp().$i18n.t('share'))
      expect(native).toHaveLength(supported ? 1 : 0)
      if (supported) {
        await native[0]!.trigger('click')
      }
      expect(sharing.share).toHaveBeenCalledOnce()
      const text = encodeURIComponent(`${POST.translations.el.title} ${window.location.href}`)
      expect(wrapper.findAll(links).map(link => link.attributes('href'))).toEqual(supported
        ? []
        : [`https://wa.me/?text=${text}`, `viber://forward?text=${text}`])
      wrapper.unmount()
    }
  })

  describe('the read event', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    // The end of the text, not of the `<article>`: that one also holds the
    // foot's way back and related activity.
    it('is sent once the end of the body is on screen and the time has passed', async () => {
      const wrapper = await mountPost()
      await vi.waitFor(() => expect(wrapper.text()).toContain('Συμμετείχε και η ΚοινΣΕπ μας.'))

      // Links are observed too (prefetch); the mark is the hidden block.
      const marks = viewport.observed().filter(element => element.matches('div[aria-hidden="true"]'))
      expect(marks).toHaveLength(1)
      expect(marks[0]!.previousElementSibling!.textContent).toContain('Συμμετείχε και η ΚοινΣΕπ μας.')
      expect(marks[0]!.nextElementSibling).toBeNull()

      viewport.enter(marks[0]!)
      await vi.advanceTimersByTimeAsync(BLOG_READ_MIN_TIME_MS)

      expect(trackBlogRead.mock.calls).toEqual([
        [{ contentName: 'Το ροζ χωράφι', contentCategory: 'Εκθέσεις & γεύσεις', contentIds: ['7'] }],
      ])
      expect(reportReading.mock.calls).toEqual([[]])
    })
  })

  it('counts one view of the post in the route once mounted', async () => {
    await mountPost()

    expect(api.callsTo('/api/blog/posts/*').filter(call => call.url.endsWith('/update-view-count'))).toEqual([
      { url: '/api/blog/posts/7/update-view-count', options: expect.objectContaining({ method: 'POST' }) },
    ])
  })
})
