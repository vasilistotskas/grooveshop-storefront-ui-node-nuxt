import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import ButtonBlogCommentLike from '~/components/Button/Blog/Comment/Like.vue'
import WebsideButtonBlogCommentLike from '~/components/variants/webside/Button/Blog/Comment/Like.vue'
import { failWith } from '~~/test/helpers/api'
import { trees } from '~~/test/helpers/trees'

/**
 * A reader likes or unlikes a comment. The like state and the parent's
 * count change only once Django accepted the toggle; a refusal is one
 * toast carrying Django's `detail`, and the click handler settles.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }))
// One session every caller shares (the button and the sign-in dialog read the
// same one), so a test can sign the reader in while the dialog is open.
const { loggedIn, ready } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), ready: ref(true) }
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

// A guest's click opens the design's lazy sign-in dialog: a module that
// loads after the test ends fails the environment teardown, so it is mocked
// by a stand-in that closes itself on sign-in, as the real one does.
vi.mock('~/components/Account/Login/FormModal.vue', async () => (await import('~~/test/helpers/signInDialog')).signInDialog('login-modal'))
vi.mock('~/components/variants/webside/Account/Login/FormModal.vue', async () => (await import('~~/test/helpers/signInDialog')).signInDialog('login-modal'))

const LIKES = '/api/blog/comments/8/like'

/**
 * A route whose answers wait until the test gives them: `handler` answers
 * the route, and `answer(body)` or `fail(status)` settles every call made
 * so far, in order.
 */
function held() {
  const calls: Array<{ resolve: (value: unknown) => void, reject: (reason: unknown) => void }> = []
  const settle = (how: (call: (typeof calls)[number]) => void) => calls.splice(0).forEach(how)
  return {
    handler: () => new Promise((resolve, reject) => {
      calls.push({ resolve, reject })
    }),
    answer: (body: unknown = { likesCount: 3, userHasLiked: true }) => settle(call => call.resolve(body)),
    fail: (status: number) => settle((call) => {
      try {
        failWith(status)()
      }
      catch (error) {
        call.reject(error)
      }
    }),
  }
}

describe.each(trees(ButtonBlogCommentLike, WebsideButtonBlogCommentLike))('$tree Button/Blog/Comment/Like', ({ C }) => {
  beforeEach(() => {
    loggedIn.value = true
    ready.value = true
    useUserStore().blogLikedComments = []
  })

  const mount = () => mountSuspended(C, { route: false, props: { blogCommentId: 8, likesCount: 2 } })
  const click = async (wrapper: Awaited<ReturnType<typeof mount>>) => {
    const settled = wrapper.findComponent({ name: 'UButton' }).props('onClick')(new MouseEvent('click'))
    await flushPromises()
    return settled
  }

  it('waits for the session before it decides who tapped, and likes once for two taps', async () => {
    api.routes({ [LIKES]: { likesCount: 3, userHasLiked: true } })
    loggedIn.value = false
    ready.value = false
    const wrapper = await mount()

    const taps = [click(wrapper), click(wrapper)]
    await flushPromises()
    expect(wrapper.find('[data-test="login-modal"]').exists()).toBe(false)

    loggedIn.value = true
    ready.value = true
    await Promise.all(taps)
    expect(api.callsTo(LIKES).map(({ options }) => options.method)).toEqual(['PUT'])
    expect(wrapper.find('[data-test="login-modal"]').exists()).toBe(false)
  })

  it('sends PUT to like an unliked comment and applies the server count', async () => {
    api.routes({ [LIKES]: { likesCount: 7, userHasLiked: true } })
    const wrapper = await mount()

    await click(wrapper)

    expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'PUT' }) }])
    expect(useUserStore().blogLikedComments).toEqual([8])
    expect(wrapper.emitted('update')).toEqual([[{ blogCommentId: 8, liked: true, likesCount: 7 }]])
  })

  it('sends DELETE to unlike a comment the reader already likes and applies the server count', async () => {
    api.routes({ [LIKES]: { likesCount: 1, userHasLiked: false } })
    useUserStore().blogLikedComments = [8]
    const wrapper = await mount()

    await click(wrapper)

    expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'DELETE' }) }])
    expect(useUserStore().blogLikedComments).toEqual([])
    expect(wrapper.emitted('update')).toEqual([[{ blogCommentId: 8, liked: false, likesCount: 1 }]])
  })

  it('shows Django\'s reason once and changes nothing when the request is refused', async () => {
    api.routes({ [LIKES]: failWith(429, { detail: 'Πολλά αιτήματα' }) })
    const wrapper = await mount()

    await expect(click(wrapper)).resolves.toBeUndefined()

    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: useNuxtApp().$i18n.t('error_occurred'), description: 'Πολλά αιτήματα', color: 'error' }))
    expect(useUserStore().blogLikedComments).toEqual([])
    expect(wrapper.emitted('update')).toBeUndefined()
  })

  it('sends one request for a double tap', async () => {
    const likes = held()
    api.routes({ [LIKES]: likes.handler })
    const wrapper = await mount()

    const first = click(wrapper)
    const second = click(wrapper)
    await flushPromises()
    likes.answer({ likesCount: 3, userHasLiked: true })
    await Promise.all([first, second])
    await flushPromises()

    expect(api.callsTo(LIKES)).toHaveLength(1)
    expect(useUserStore().blogLikedComments).toEqual([8])
    expect(wrapper.emitted('update')).toEqual([[{ blogCommentId: 8, liked: true, likesCount: 3 }]])
  })

  // A shared device: the reader signs out while their click is out. Its
  // answer is theirs, not the next session's.
  it('writes nothing when the reader signed out before the toggle was answered', async () => {
    const likes = held()
    api.routes({ [LIKES]: likes.handler })
    const wrapper = await mount()
    const settled = click(wrapper)
    await vi.waitFor(() => expect(api.callsTo(LIKES)).toHaveLength(1))

    // What the auth plugin's sign-out does.
    useUserStore().clearAccountState()
    likes.answer()
    await settled
    await flushPromises()

    expect(useUserStore().blogLikedComments).toEqual([])
    expect(wrapper.emitted('update')).toBeUndefined()
  })

  describe('a guest taps the like', () => {
    const dialog = (wrapper: Awaited<ReturnType<typeof mount>>) => wrapper.find('[data-test="login-modal"]')
    const tapAsGuest = async () => {
      loggedIn.value = false
      const wrapper = await mount()
      await click(wrapper)
      await vi.waitFor(() => expect(dialog(wrapper).exists()).toBe(true))
      return wrapper
    }
    const signIn = async () => {
      loggedIn.value = true
      await flushPromises()
    }

    it('opens the sign-in, with no request and no error toast', async () => {
      const wrapper = await tapAsGuest()

      expect(api.callsTo(LIKES)).toHaveLength(0)
      expect(toastAdd).not.toHaveBeenCalled()
      expect(wrapper.emitted('update')).toBeUndefined()
    })

    it('sends PUT after they have signed in and closes the sign-in', async () => {
      api.routes({ [LIKES]: { likesCount: 6, userHasLiked: true } })
      const wrapper = await tapAsGuest()

      await signIn()

      expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'PUT' }) }])
      expect(useUserStore().blogLikedComments).toEqual([8])
      expect(wrapper.emitted('update')).toEqual([[{ blogCommentId: 8, liked: true, likesCount: 6 }]])
      expect(toastAdd).not.toHaveBeenCalled()
      expect(dialog(wrapper).exists()).toBe(false)
    })

    it('sends one PUT when they tap again while the sign-in\'s like is on its way', async () => {
      const likes = held()
      api.routes({ [LIKES]: likes.handler })
      const wrapper = await tapAsGuest()
      await signIn()

      const tapped = click(wrapper)
      await flushPromises()
      likes.answer({ likesCount: 5, userHasLiked: true })
      await tapped
      await flushPromises()

      expect(api.callsTo(LIKES)).toHaveLength(1)
      expect(useUserStore().blogLikedComments).toEqual([8])
      expect(wrapper.emitted('update')).toEqual([[{ blogCommentId: 8, liked: true, likesCount: 5 }]])
      expect(toastAdd).not.toHaveBeenCalled()
    })

    // A shared device: the reader signs out while the sign-in's PUT is
    // out. Its answer is the signed-out account's: it changes nothing and
    // says nothing.
    it.each([
      ['accepted', (likes: ReturnType<typeof held>) => likes.answer({ likesCount: 5, userHasLiked: true })],
      ['refused', (likes: ReturnType<typeof held>) => likes.fail(502)],
    ])('does nothing with a sign-in like that is %s after they signed out', async (_case, settle) => {
      const likes = held()
      api.routes({ [LIKES]: likes.handler })
      const wrapper = await tapAsGuest()
      await signIn()

      useUserStore().clearAccountState()
      loggedIn.value = false
      settle(likes)
      await flushPromises()

      expect(api.callsTo(LIKES)).toHaveLength(1)
      expect(useUserStore().blogLikedComments).toEqual([])
      expect(wrapper.emitted('update')).toBeUndefined()
      expect(toastAdd).not.toHaveBeenCalled()
    })

    it('likes nothing when they close the sign-in without signing in, nor when they sign in later', async () => {
      api.routes({ [LIKES]: { likesCount: 6, userHasLiked: true } })
      const wrapper = await tapAsGuest()

      await dialog(wrapper).trigger('click')
      await flushPromises()
      expect(dialog(wrapper).exists()).toBe(false)
      await signIn()

      expect(api.callsTo(LIKES)).toHaveLength(0)
      expect(toastAdd).not.toHaveBeenCalled()
    })
  })

  it('names the button with the count it shows without parentheses (WCAG 2.5.3 Label in Name)', async () => {
    const wrapper = await mount()
    const button = wrapper.find('button')

    expect(button.text()).toBe('2')
    expect(button.attributes('aria-label')).toMatch(/:\s*2$/)
    expect(button.attributes('aria-label')).not.toContain('(')
  })
})
