import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { clearNuxtData } from '#app'
import BlogPostComments from '~/components/Blog/Post/Comments/index.vue'
import WebsideBlogPostComments from '~/components/variants/webside/Blog/Post/Comments/index.vue'
import { makeBlogComment } from '~~/test/fixtures/blog'
import { failWith } from '~~/test/helpers/api'
import { trees } from '~~/test/helpers/trees'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const { toastAdd } = vi.hoisted(() => ({
  toastAdd: vi.fn(),
}))
const session = vi.hoisted(() => ({ loggedIn: undefined as any, user: undefined as any }))

mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
mockNuxtImport('useUserSession', () => () => {
  session.loggedIn ??= ref(false)
  session.user ??= ref(null)
  return {
    loggedIn: session.loggedIn,
    user: session.user,
    session: ref({}),
    ready: ref(true),
    error: ref(null),
    fetch: () => Promise.resolve(),
    clear: () => Promise.resolve(),
  }
})

/** Comments off: Django's feature, which both trees read. */
function commentsOff() {
  setTenantFeatures({ blogComments: false })
}

const PROXY_URL = '/api/blog/posts/42/comments'
// DRF's `request.build_absolute_uri()` — an absolute Django origin that must
// never be hit directly from the browser (H20).
const NEXT_PAGE_URL = 'https://api.webside.gr/api/v1/blog/post/42/comments'
  + '?cursor=Y3Vyc29yOjE%3D&pageSize=3&paginationType=cursor&languageCode=el&approved=true&parent_Isnull=true'

const comment = (id: number, createdAt: string) => makeBlogComment({ id, createdAt, updatedAt: createdAt })

const page = (results: ReturnType<typeof comment>[], next: string | null = null) => ({
  count: results.length,
  links: { next, previous: null },
  results,
})

/**
 * The component's own `<i18n>` copy (el), which the global `$i18n.t`
 * cannot reach: the button labels are how a reader finds the actions.
 */
const COPY = {
  loadMore: 'Φόρτωσε περισσότερα',
  write: 'Γράψε σχόλιο',
}

/**
 * Every child the body stubs is rendered `Lazy…`, which Nuxt compiles to a
 * direct async import that no stub key matches — so the modules those
 * imports load are mocked instead. The comments list renders the ids it
 * was handed, in order; the form is one button submitting a fixed value.
 */
const { ListStub, FormStub, ModalStub } = await vi.hoisted(async () => {
  const { defineComponent, h } = await import('vue')
  return {
    ListStub: defineComponent({
      props: { comments: { type: Array as () => { id: number }[], default: () => [] }, blogPostId: { type: String, default: '' } },
      setup: props => () => h('ol', { 'data-post': props.blogPostId }, props.comments.map(c => h('li', { 'data-comment': c.id }))),
    }),
    FormStub: defineComponent({
      emits: ['submit'],
      setup: (_, { emit }) => () => h('button', { 'data-test': 'submit', 'onClick': () => emit('submit', { content: 'Νέο σχόλιο' }) }),
    }),
    ModalStub: defineComponent({
      props: { modelValue: Boolean },
      setup: props => () => props.modelValue ? h('div', { role: 'dialog' }) : null,
    }),
  }
})
vi.mock('~/components/Blog/Post/Comments/List.vue', () => ({ default: ListStub }))
vi.mock('~/components/variants/webside/Blog/Post/Comments/List.vue', () => ({ default: ListStub }))
vi.mock('~/components/DynamicForm/index.vue', () => ({ default: FormStub }))
vi.mock('~/components/Account/Login/FormModal.vue', () => ({ default: ModalStub }))
vi.mock('~/components/variants/webside/Account/Login/FormModal.vue', () => ({ default: ModalStub }))

describe.each(trees(BlogPostComments, WebsideBlogPostComments))('$tree BlogPostComments', ({ tree, C }) => {
  const mount = (commentsCount = 2) => mountSuspended(C, {
    route: false,
    props: { blogPostId: '42', commentsCount, displayImageOf: 'user' },
  })

  const renderedIds = (wrapper: Awaited<ReturnType<typeof mount>>) =>
    wrapper.findAll('[data-comment]').map(li => Number(li.attributes('data-comment')))

  const button = (wrapper: Awaited<ReturnType<typeof mount>>, label: string) =>
    wrapper.findAll('button').find(b => b.text() === label)
  const loadMore = (wrapper: Awaited<ReturnType<typeof mount>>) => button(wrapper, COPY.loadMore)

  beforeEach(() => {
    clearNuxtData()
    useState<CursorState>('cursor-state').value = generateInitialCursorState()
    useUserStore().blogLikedComments = []
    setTenant()
    setTenantFeatures({ blogComments: true })
    if (session.loggedIn) session.loggedIn.value = false
    if (session.user) session.user.value = null
  })

  // A share link draws the post at an address of its own, so the cards
  // learn the post from the list, never from the route.
  it('hands the list the post it was given', async () => {
    api.routes({ [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')]) })
    const wrapper = await mount()
    await flushPromises()

    expect(wrapper.get('ol').attributes('data-post')).toBe('42')
  })

  it('loads the next page through the Nuxt proxy route, never the absolute Django URL', async () => {
    api.routes({ [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')], NEXT_PAGE_URL) })
    const wrapper = await mount()
    await flushPromises()
    api.routes({ [PROXY_URL]: page([comment(2, '2026-07-01T00:00:00Z')]) })

    await loadMore(wrapper)!.trigger('click')
    await flushPromises()

    expect(api.mock.calls.filter(([url]) => String(url).startsWith('http'))).toEqual([])
    // The load-more request carries the query parsed out of `links.next`.
    expect(api.callsTo(PROXY_URL).at(-1)!.options).toEqual({
      query: expect.objectContaining({ cursor: 'Y3Vyc29yOjE=', pageSize: '3' }),
    })
    expect(renderedIds(wrapper)).toEqual([1, 2])
    // The last page has no `next`: the button goes away.
    expect(loadMore(wrapper)).toBeUndefined()
  })

  it('merges a loaded page without duplicates, newest first', async () => {
    api.routes({ [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')], NEXT_PAGE_URL) })
    const wrapper = await mount()
    await flushPromises()
    api.routes({ [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z'), comment(3, '2026-08-05T00:00:00Z')]) })

    await loadMore(wrapper)!.trigger('click')
    await flushPromises()

    expect(renderedIds(wrapper)).toEqual([3, 1])
  })

  it('toasts an error and keeps the loaded comments when the next page fails', async () => {
    api.routes({ [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')], NEXT_PAGE_URL) })
    const wrapper = await mount()
    await flushPromises()
    api.routes({
      [PROXY_URL]: () => {
        throw new Error('502')
      },
    })

    await loadMore(wrapper)!.trigger('click')
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: expect.any(String), color: 'error' }))
    expect(renderedIds(wrapper)).toEqual([1])
  })

  it('loads the signed-in reader\'s like state for the first page', async () => {
    session.loggedIn.value = true
    session.user.value = { id: 7 }
    api.routes({
      [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z'), comment(2, '2026-07-01T00:00:00Z')]),
      '/api/blog/comments/liked-comments': { likedCommentIds: [2] },
    })

    const wrapper = await mount()
    await flushPromises()

    expect(renderedIds(wrapper)).toEqual([1, 2])
    expect(button(wrapper, COPY.write)).toBeUndefined()
    expect(wrapper.get('[data-test="submit"]').attributes('id')).toBe('add-comment-form-with-comments')
    expect(api.callsTo('/api/blog/comments/liked-comments')).toEqual([{
      url: '/api/blog/comments/liked-comments',
      options: expect.objectContaining({ method: 'POST', body: { commentIds: [1, 2] } }),
    }])
    expect(useUserStore().blogLikedComments).toEqual([2])
  })

  it('asks the like state of a loaded next page once, for that page only', async () => {
    session.loggedIn.value = true
    session.user.value = { id: 7 }
    api.routes({
      [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')], NEXT_PAGE_URL),
      '/api/blog/comments/liked-comments': { likedCommentIds: [] },
    })
    const wrapper = await mount()
    await flushPromises()
    api.routes({
      [PROXY_URL]: page([comment(2, '2026-07-01T00:00:00Z')]),
      '/api/blog/comments/liked-comments': { likedCommentIds: [2] },
    })

    await loadMore(wrapper)!.trigger('click')
    await flushPromises()

    expect(api.callsTo('/api/blog/comments/liked-comments').map(call => call.options.body))
      .toEqual([{ commentIds: [1] }, { commentIds: [2] }])
    expect(useUserStore().blogLikedComments).toEqual([2])
  })

  it('still shows the comments when their like state cannot be loaded', async () => {
    session.loggedIn.value = true
    session.user.value = { id: 7 }
    api.routes({
      [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')]),
      '/api/blog/comments/liked-comments': failWith(502),
    })

    const wrapper = await mount()
    await flushPromises()

    expect(renderedIds(wrapper)).toEqual([1])
    expect(useUserStore().blogLikedComments).toEqual([])
    // An unmarked like is not worth interrupting the reader for.
    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('never asks a guest\'s like state', async () => {
    api.routes({ [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')]) })

    await mount()
    await flushPromises()

    expect(api.callsTo('/api/blog/comments/liked-comments')).toEqual([])
  })

  it('loads the reader\'s like state for comments on screen when the session arrives after setup', async () => {
    api.routes({
      [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z'), comment(2, '2026-07-01T00:00:00Z')]),
      '/api/blog/comments/liked-comments': { likedCommentIds: [2] },
    })
    const wrapper = await mount()
    await flushPromises()
    expect(renderedIds(wrapper)).toEqual([1, 2])
    expect(api.callsTo('/api/blog/comments/liked-comments')).toEqual([])

    session.loggedIn.value = true
    session.user.value = { id: 7 }
    await flushPromises()

    expect(api.callsTo('/api/blog/comments/liked-comments')).toEqual([{
      url: '/api/blog/comments/liked-comments',
      options: expect.objectContaining({ method: 'POST', body: { commentIds: [1, 2] } }),
    }])
    expect(useUserStore().blogLikedComments).toEqual([2])
  })

  it('posts a signed-in reader\'s comment in the page locale and re-fetches on success', async () => {
    session.loggedIn.value = true
    session.user.value = { id: 7 }
    const created = comment(9, '2026-08-09T00:00:00Z')
    api.routes({
      [PROXY_URL]: page([]),
      '/api/blog/comments': created,
    })
    const wrapper = await mount(0)
    await flushPromises()
    expect(wrapper.findAll('button').map(b => b.text())).toEqual([COPY.write])
    expect(wrapper.findAll('[data-test="submit"]')).toHaveLength(0)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(button(wrapper, COPY.write)).toBeUndefined()
    expect(wrapper.get('[data-test="submit"]').attributes('id')).toBe('add-comment-form')
    const fetchesBefore = api.callsTo(PROXY_URL).length

    await wrapper.find('[data-test="submit"]').trigger('click')
    await flushPromises()

    expect(api.callsTo('/api/blog/comments')[0]!.options).toMatchObject({
      method: 'POST',
      body: { post: 42, user: 7, translations: { el: { content: 'Νέο σχόλιο' } } },
    })
    expect(wrapper.emitted('reply-add')).toEqual([[created]])
    expect(api.callsTo(PROXY_URL).length).toBe(fetchesBefore + 1)
    expect(toastAdd).toHaveBeenCalledWith({ title: expect.any(String), color: 'success' })
  })

  it.each([
    ['published', true, 'Το σχόλιό σου δημοσιεύτηκε'],
    ['waiting for approval', false, 'Το σχόλιό σου θα εμφανιστεί μόλις εγκριθεί'],
  ])('says the comment is %s, as Django answered', async (_, approved, title) => {
    session.loggedIn.value = true
    session.user.value = { id: 7 }
    api.routes({ [PROXY_URL]: page([]), '/api/blog/comments': makeBlogComment({ id: 9, approved }) })
    const wrapper = await mount(0)
    await flushPromises()
    await wrapper.get('button').trigger('click')
    await flushPromises()

    await wrapper.get('[data-test="submit"]').trigger('click')
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith({ title, color: 'success' })
  })

  it('toasts an error when the comment is refused', async () => {
    session.loggedIn.value = true
    session.user.value = { id: 7 }
    api.routes({
      [PROXY_URL]: page([]),
      '/api/blog/comments': failWith(400),
    })
    const wrapper = await mount(0)
    await flushPromises()
    expect(wrapper.findAll('button').map(b => b.text())).toEqual([COPY.write])
    expect(wrapper.findAll('[data-test="submit"]')).toHaveLength(0)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(button(wrapper, COPY.write)).toBeUndefined()
    expect(wrapper.get('[data-test="submit"]').attributes('id')).toBe('add-comment-form')
    const fetchesBefore = api.callsTo(PROXY_URL).length

    await wrapper.find('[data-test="submit"]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('reply-add')).toBeUndefined()
    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: expect.any(String), color: 'error' }))
    expect(api.callsTo(PROXY_URL)).toHaveLength(fetchesBefore)
  })

  it('opens sign-in for a guest writing the first comment', async () => {
    api.routes({ [PROXY_URL]: page([]) })
    const wrapper = await mount(0)
    await flushPromises()

    expect(wrapper.findAll('button').map(b => b.text())).toEqual([COPY.write])
    expect(wrapper.findAll('[role="dialog"]')).toHaveLength(0)
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(wrapper.findAll('[role="dialog"]')).toHaveLength(1))
    expect(wrapper.findAll('[data-test="submit"]')).toHaveLength(0)
  })

  it('creates a separate member button when the guest session changes', async () => {
    api.routes({ [PROXY_URL]: page([]) })
    const wrapper = await mount(0)
    await flushPromises()
    const guest = wrapper.get('button')
    expect(guest.text()).toBe(COPY.write)

    session.loggedIn.value = true
    session.user.value = { id: 9 }
    await flushPromises()

    const member = wrapper.get('button')
    expect(member.element).not.toBe(guest.element)
    expect(member.text()).toBe(COPY.write)
    expect(wrapper.findAll('[data-test="submit"]')).toHaveLength(0)
  })

  it('renders nothing, and asks for no comments, when the merchant turned comments off', async () => {
    commentsOff()
    api.routes({
      [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')]),
    })

    const wrapper = await mount()
    await flushPromises()

    expect(wrapper.find('#blog-post-comments').exists()).toBe(false)
    expect(renderedIds(wrapper)).toEqual([])
    // Fetched behind the hidden section, they would still ship in the
    // page payload.
    expect(api.callsTo(PROXY_URL)).toEqual([])
  })

  // The query carries the page's locale, and a changed reactive option
  // refetches whatever `immediate` said; `enabled` blocks every run.
  it.runIf(tree === 'default')('asks for no comments either when the language of the page changes', async () => {
    commentsOff()
    api.routes({
      '/api/settings/public': { settings: { BLOG_COMMENTS_ENABLED: 'False' } },
      [PROXY_URL]: page([comment(1, '2026-08-01T00:00:00Z')]),
    })
    await mount()
    await flushPromises()
    const { locale } = useNuxtApp().$i18n

    try {
      locale.value = 'en'
      await flushPromises()

      expect(api.callsTo(PROXY_URL)).toEqual([])
    }
    finally {
      locale.value = 'el'
    }
  })
})
