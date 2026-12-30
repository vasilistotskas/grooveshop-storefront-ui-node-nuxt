import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import BlogPostCommentsCard from '~/components/Blog/Post/Comments/Card.vue'
import BlogPostCommentsReadingBadge from '~/components/Blog/Post/Comments/ReadingBadge.vue'
import WebsideBlogPostCommentsCard from '~/components/variants/webside/Blog/Post/Comments/Card.vue'
import { makeBlogComment } from '~~/test/fixtures/blog'
import { failWith } from '~~/test/helpers/api'
import { trees } from '~~/test/helpers/trees'

/**
 * One comment: its replies load on demand with the reader's like state,
 * and a signed-in reader answers it. A failed load or a refused reply is
 * one toast, and the card stays usable — a refused load used to leave
 * the replies spinner up with nothing said.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }))
// One session every caller shares (the card and the sign-in dialog read the
// same one), so a test can sign the reader in while the dialog is open.
const { loggedIn, ready } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(true), ready: ref(true) }
})
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
// The full surface: the app's auth plugin reads it at boot.
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user: ref({ id: 7 }),
  session: ref({}),
  ready,
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

// The avatar, the reply form and the sign-in dialog are rendered `Lazy…` (a
// direct async import no stub key matches), so their modules are mocked.
const { FormStub, NoopStub } = await vi.hoisted(async () => {
  const { defineComponent, h } = await import('vue')
  return {
    FormStub: defineComponent({
      emits: ['submit'],
      setup: (_, { emit }) => () => h('button', { 'data-test': 'send-reply', 'onClick': () => emit('submit', { content: 'Νέα απάντηση' }) }),
    }),
    NoopStub: defineComponent({ render: () => null }),
  }
})
vi.mock('~/components/DynamicForm/index.vue', () => ({ default: FormStub }))
vi.mock('~/components/User/Avatar.vue', () => ({ default: NoopStub }))
vi.mock('~/components/Account/Login/FormModal.vue', async () => (await import('~~/test/helpers/signInDialog')).signInDialog('login-modal'))
vi.mock('~/components/variants/webside/Account/Login/FormModal.vue', async () => (await import('~~/test/helpers/signInDialog')).signInDialog('login-modal'))

const COMMENT = makeBlogComment({ id: 1, hasReplies: true, repliesCount: 2 })
const REPLIES = '/api/blog/comments/1/replies'
const replyPage = {
  count: 2,
  links: { next: null, previous: null },
  results: [makeBlogComment({ id: 5, isReply: true, parent: 1 }), makeBlogComment({ id: 6, isReply: true, parent: 1 })],
}

describe.each(trees(BlogPostCommentsCard, WebsideBlogPostCommentsCard))('$tree Blog/Post/Comments/Card', ({ own, C }) => {
  beforeEach(() => {
    loggedIn.value = true
    // The comment list seeds the page's cursor state before any card mounts.
    useState<CursorState>('cursor-state').value = generateInitialCursorState()
    useUserStore().blogLikedComments = []
  })

  const mount = (comment = COMMENT) => mountSuspended(C, {
    route: false,
    props: { comment, blogPostId: '42', displayImageOf: 'user' },
    global: {
      stubs: {
        [own('BlogPostCommentsCard')]: { props: ['comment', 'blogPostId'], template: '<div data-reply :data-post="blogPostId" />' },
        [own('ButtonBlogCommentLike')]: {
          props: ['blogCommentId', 'likesCount'],
          emits: ['update'],
          template: '<button data-stub="like" :data-count="likesCount" @click="$emit(\'update\', { blogCommentId, liked: true, likesCount: 9 })" />',
        },
        [own('Pagination')]: true,
      },
    },
  })
  type Wrapper = Awaited<ReturnType<typeof mount>>
  const showReplies = async (wrapper: Wrapper) => {
    await wrapper.findAll('button').find(b => b.text() === '2 Απαντήσεις')!.trigger('click')
    await flushPromises()
  }

  it('signs the comment with its author\'s name', async () => {
    const wrapper = await mount()

    expect(wrapper.get('summary').text()).toContain('Μαρία Παπαδοπούλου')
  })

  it('shows the reader\'s badge beside their name, as text', async () => {
    const wrapper = await mount(makeBlogComment({ id: 1, readingBadge: '<b>Daily</b> reader' }))

    const badge = wrapper.getComponent(BlogPostCommentsReadingBadge)
    expect(badge.text()).toBe('<b>Daily</b> reader')
    expect(badge.find('b').exists()).toBe(false)
    // In the heading with the name, ahead of the date.
    expect(wrapper.get('summary').element.contains(badge.element)).toBe(true)
  })

  it('has no badge for a reader who does not show one', async () => {
    const wrapper = await mount(makeBlogComment({ id: 1, readingBadge: null }))

    expect(wrapper.findComponent(BlogPostCommentsReadingBadge).exists()).toBe(false)
  })

  it('sets the like count to the server\'s count when the like button reports a like', async () => {
    const wrapper = await mount(makeBlogComment({ id: 1, likesCount: 0 }))
    expect(wrapper.get('[data-stub="like"]').attributes('data-count')).toBe('0')

    await wrapper.get('[data-stub="like"]').trigger('click')

    expect(wrapper.get('[data-stub="like"]').attributes('data-count')).toBe('9')
  })

  // A comment outlives its author's account (Django's `user` is SET_NULL),
  // and Django then sends `user: null`.
  it('says the account was deleted where a deleted author\'s name would be', async () => {
    const wrapper = await mount(makeBlogComment({ id: 1, user: null }))

    expect(wrapper.get('summary').text()).toContain('Διαγραμμένος λογαριασμός')
    expect(wrapper.text()).toContain('Σχόλιο 1')
  })

  it('shows the replies and the reader\'s like state for them', async () => {
    api.routes({ [REPLIES]: replyPage, '/api/blog/comments/liked-comments': { likedCommentIds: [5] } })
    const wrapper = await mount()

    await showReplies(wrapper)

    expect(wrapper.findAll('[data-reply]').map(reply => reply.attributes('data-post'))).toEqual(['42', '42'])
    expect(api.callsTo('/api/blog/comments/liked-comments').map(call => call.options.body)).toEqual([{ commentIds: [5, 6] }])
    expect(useUserStore().blogLikedComments).toEqual([5])
  })

  it('loads the reader\'s like state for open replies when the session arrives after setup', async () => {
    loggedIn.value = false
    api.routes({ [REPLIES]: replyPage, '/api/blog/comments/liked-comments': { likedCommentIds: [5] } })
    const wrapper = await mount()

    await showReplies(wrapper)
    expect(wrapper.findAll('[data-reply]')).toHaveLength(2)
    expect(api.callsTo('/api/blog/comments/liked-comments')).toEqual([])

    loggedIn.value = true
    await flushPromises()

    expect(api.callsTo('/api/blog/comments/liked-comments')).toEqual([{
      url: '/api/blog/comments/liked-comments',
      options: expect.objectContaining({ method: 'POST', body: { commentIds: [5, 6] } }),
    }])
    expect(useUserStore().blogLikedComments).toEqual([5])
  })

  it('says so when the replies cannot be loaded, and offers them again', async () => {
    api.routes({ [REPLIES]: failWith(502) })
    const wrapper = await mount()

    await showReplies(wrapper)

    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: 'Σφάλμα φόρτωσης απαντήσεων', color: 'error' }))
    expect(wrapper.findAll('[data-reply]')).toHaveLength(0)
    const retry = wrapper.findAll('button').find(b => b.text() === '2 Απαντήσεις')!
    expect(retry.attributes('disabled')).toBeUndefined()
  })

  it.each([
    ['published', true, 'Το σχόλιό σου δημοσιεύτηκε'],
    ['waiting for approval', false, 'Το σχόλιό σου θα εμφανιστεί μόλις εγκριθεί'],
  ])('says the reply is %s, as Django answered', async (_, approved, title) => {
    api.routes({ '/api/blog/comments': makeBlogComment({ id: 9, isReply: true, parent: 1, approved }), [REPLIES]: replyPage })
    const wrapper = await mount()

    await wrapper.findAll('button').find(b => b.attributes('aria-label') === 'Απάντηση')!.trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[data-test="send-reply"]').exists()).toBe(true))
    await wrapper.get('[data-test="send-reply"]').trigger('click')
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith({ title, color: 'success' })
  })

  it('posts a reply under the comment and shows it with the others', async () => {
    const created = makeBlogComment({ id: 9, isReply: true, parent: 1 })
    api.routes({ '/api/blog/comments': created, [REPLIES]: replyPage })
    const wrapper = await mount()

    await wrapper.findAll('button').find(b => b.attributes('aria-label') === 'Απάντηση')!.trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.find('[data-test="send-reply"]').exists()).toBe(true))
    await wrapper.get('[data-test="send-reply"]').trigger('click')
    await flushPromises()

    expect(api.callsTo('/api/blog/comments')[0]!.options).toMatchObject({
      method: 'POST',
      body: { post: 42, user: 7, parent: 1, translations: { el: { content: 'Νέα απάντηση' } } },
    })
    expect(wrapper.emitted('reply-add')).toEqual([[created]])
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
    expect(wrapper.findAll('[data-reply]')).toHaveLength(2)
  })

  it('keeps the form open and says so when the reply is refused', async () => {
    api.routes({ '/api/blog/comments': failWith(400) })
    const wrapper = await mount()

    await wrapper.findAll('button').find(b => b.attributes('aria-label') === 'Απάντηση')!.trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[data-test="send-reply"]').exists()).toBe(true))
    await wrapper.get('[data-test="send-reply"]').trigger('click')
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: 'Σφάλμα δημιουργίας σχολίου', color: 'error' }))
    expect(wrapper.emitted('reply-add')).toBeUndefined()
    expect(wrapper.find('[data-test="send-reply"]').exists()).toBe(true)
  })

  it('waits for the session before it decides who taps reply, and opens it once for two taps', async () => {
    loggedIn.value = false
    ready.value = false
    const wrapper = await mount()
    const reply = wrapper.findAll('button').find(b => b.attributes('aria-label') === 'Απάντηση')!
    await reply.trigger('click')
    await reply.trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="login-modal"]').exists()).toBe(false)

    loggedIn.value = true
    ready.value = true
    await vi.waitFor(() => expect(wrapper.find('[data-test="send-reply"]').exists()).toBe(true))
    expect(wrapper.find('[data-test="login-modal"]').exists()).toBe(false)
  })

  describe('a guest taps reply', () => {
    const dialog = (wrapper: Wrapper) => wrapper.find('[data-test="login-modal"]')
    const tapReplyAsGuest = async () => {
      loggedIn.value = false
      const wrapper = await mount()
      await wrapper.findAll('button').find(b => b.attributes('aria-label') === 'Απάντηση')!.trigger('click')
      await vi.waitFor(() => expect(dialog(wrapper).exists()).toBe(true))
      return wrapper
    }
    const signIn = async () => {
      loggedIn.value = true
      await flushPromises()
    }

    it('opens the sign-in with no error toast and without opening the reply form', async () => {
      const wrapper = await tapReplyAsGuest()

      expect(toastAdd).not.toHaveBeenCalled()
      expect(wrapper.find('[data-test="send-reply"]').exists()).toBe(false)
    })

    it('opens the reply form and closes the sign-in once signed in', async () => {
      const wrapper = await tapReplyAsGuest()

      await signIn()
      await vi.waitFor(() => expect(wrapper.find('[data-test="send-reply"]').exists()).toBe(true))

      expect(toastAdd).not.toHaveBeenCalled()
      expect(dialog(wrapper).exists()).toBe(false)
    })

    it('does not open the reply form when they close the sign-in without signing in, nor when they sign in later', async () => {
      const wrapper = await tapReplyAsGuest()

      await dialog(wrapper).trigger('click')
      await flushPromises()
      expect(dialog(wrapper).exists()).toBe(false)
      await signIn()

      expect(wrapper.find('[data-test="send-reply"]').exists()).toBe(false)
      expect(toastAdd).not.toHaveBeenCalled()
    })
  })
})
