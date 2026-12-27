import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import ButtonBlogPostLike from '~/components/Button/Blog/Post/Like.vue'
import WebsideButtonBlogPostLike from '~/components/variants/webside/Button/Blog/Post/Like.vue'
import { failWith } from '~~/test/helpers/api'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { componentTexts } from '~~/test/helpers/componentTexts'
import likeSource from '~/components/Button/Blog/Post/Like.vue?raw'
import websideLikeSource from '~/components/variants/webside/Button/Blog/Post/Like.vue?raw'

/**
 * A reader likes or unlikes a post. The button sends PUT to like and DELETE
 * to unlike, and the store's like state and the parent's count change only
 * once Django answers with the count and state it set; a refusal is one
 * toast carrying Django's `detail`, and the click handler settles — UButton
 * awaits it, so a rejection would reach Vue's error handler.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('useRequestApi', () => () => api)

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

const LIKES = '/api/blog/posts/3/like'
const LOOKUP = '/api/blog/posts/liked-posts'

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
    answer: (body: unknown) => settle(call => call.resolve(body)),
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

describe.each(trees(ButtonBlogPostLike, WebsideButtonBlogPostLike))('$tree Button/Blog/Post/Like', ({ C, tree }) => {
  beforeEach(() => {
    loggedIn.value = true
    ready.value = true
    useUserStore().blogLikedPosts = []
    setTenant()
  })

  const mount = () => mountSuspended(C, { route: false, props: { blogPostId: 3, likesCount: 4 } })
  const click = async (wrapper: Awaited<ReturnType<typeof mount>>) => {
    const settled = wrapper.findComponent({ name: 'UButton' }).props('onClick')(new MouseEvent('click'))
    await flushPromises()
    return settled
  }

  it('waits for the session before it decides who tapped, and likes once for two taps', async () => {
    api.routes({ [LIKES]: { likesCount: 11, userHasLiked: true } })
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

  it('sends PUT to like an unliked post and applies the server count and state', async () => {
    api.routes({ [LIKES]: { likesCount: 11, userHasLiked: true } })
    const wrapper = await mount()

    await click(wrapper)

    expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'PUT' }) }])
    expect(useUserStore().blogLikedPosts).toEqual([3])
    expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true, likesCount: 11 }]])
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
  })

  it('sends DELETE to unlike a post the reader already likes and applies the server count', async () => {
    api.routes({ [LIKES]: { likesCount: 2, userHasLiked: false } })
    useUserStore().blogLikedPosts = [3]
    const wrapper = await mount()

    await click(wrapper)

    expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'DELETE' }) }])
    expect(useUserStore().blogLikedPosts).toEqual([])
    expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: false, likesCount: 2 }]])
  })

  it('shows Django\'s reason once and changes nothing when the request is refused', async () => {
    api.routes({ [LIKES]: failWith(429, { detail: 'Πολλά αιτήματα' }) })
    const wrapper = await mount()

    await expect(click(wrapper)).resolves.toBeUndefined()

    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: useNuxtApp().$i18n.t('error_occurred'), description: 'Πολλά αιτήματα', color: 'error' }))
    expect(useUserStore().blogLikedPosts).toEqual([])
    expect(wrapper.emitted('update')).toBeUndefined()
  })

  it('sends one request for a double tap', async () => {
    const likes = held()
    api.routes({ [LIKES]: likes.handler })
    const wrapper = await mount()

    const first = click(wrapper)
    const second = click(wrapper)
    await flushPromises()
    likes.answer({ likesCount: 5, userHasLiked: true })
    await Promise.all([first, second])
    await flushPromises()

    expect(api.callsTo(LIKES)).toHaveLength(1)
    expect(useUserStore().blogLikedPosts).toEqual([3])
    expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true, likesCount: 5 }]])
    expect(toastAdd).toHaveBeenCalledTimes(1)
  })

  // A shared device: the reader signs out while their click is out. Its
  // answer is theirs, not the next session's.
  it.each([
    ['accepted', (likes: ReturnType<typeof held>) => likes.answer({ likesCount: 5, userHasLiked: true })],
    ['refused', (likes: ReturnType<typeof held>) => likes.fail(502)],
  ])('writes and says nothing when the reader signed out before the like was %s', async (_case, settle) => {
    const likes = held()
    api.routes({ [LIKES]: likes.handler })
    const wrapper = await mount()
    const settled = click(wrapper)
    await vi.waitFor(() => expect(api.callsTo(LIKES)).toHaveLength(1))

    // What the auth plugin's sign-out does.
    useUserStore().clearAccountState()
    loggedIn.value = false
    settle(likes)
    await settled
    await flushPromises()

    expect(useUserStore().blogLikedPosts).toEqual([])
    expect(wrapper.emitted('update')).toBeUndefined()
    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('falls back to a generic message when the refusal names no reason', async () => {
    api.routes({ [LIKES]: failWith(502) })
    const wrapper = await mount()

    await click(wrapper)

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: useNuxtApp().$i18n.t('error_occurred'), color: 'error' }))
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

      expect(api.callsTo('/api/blog/*')).toHaveLength(0)
      expect(toastAdd).not.toHaveBeenCalled()
      expect(wrapper.emitted('update')).toBeUndefined()
    })

    it('sends PUT with no lookup after they have signed in, confirms it, and closes the sign-in', async () => {
      api.routes({ [LIKES]: { likesCount: 9, userHasLiked: true } })
      const wrapper = await tapAsGuest()

      await signIn()

      expect(api.callsTo(LOOKUP)).toEqual([])
      expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'PUT' }) }])
      expect(useUserStore().blogLikedPosts).toEqual([3])
      expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true, likesCount: 9 }]])
      expect(toastAdd).toHaveBeenCalledTimes(1)
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
      expect(dialog(wrapper).exists()).toBe(false)
    })

    // PUT is idempotent: even if the store already held the post as liked,
    // sign-in resume sends PUT (never DELETE) and confirms the server state.
    it('sends PUT even when the store already held the post as liked', async () => {
      api.routes({ [LIKES]: { likesCount: 4, userHasLiked: true } })
      const wrapper = await tapAsGuest()
      useUserStore().blogLikedPosts = [3]

      await signIn()

      expect(api.callsTo(LOOKUP)).toEqual([])
      expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'PUT' }) }])
      expect(useUserStore().blogLikedPosts).toEqual([3])
      expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true, likesCount: 4 }]])
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: 'Προστέθηκε στα αγαπημένα', color: 'success' })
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
      expect(useUserStore().blogLikedPosts).toEqual([3])
      expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true, likesCount: 5 }]])
      expect(toastAdd).toHaveBeenCalledTimes(1)
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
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
      expect(useUserStore().blogLikedPosts).toEqual([])
      expect(wrapper.emitted('update')).toBeUndefined()
      expect(toastAdd).not.toHaveBeenCalled()
    })

    it('likes nothing when they close the sign-in without signing in, nor when they sign in later', async () => {
      api.routes({ [LIKES]: { likesCount: 5, userHasLiked: true } })
      const wrapper = await tapAsGuest()

      await dialog(wrapper).trigger('click')
      await flushPromises()
      expect(dialog(wrapper).exists()).toBe(false)
      await signIn()

      expect(api.callsTo('/api/blog/*')).toHaveLength(0)
      expect(toastAdd).not.toHaveBeenCalled()
    })
  })

  it('is not drawn on a store without customer accounts, which has no sign-in to offer', async () => {
    setTenantFeatures({ customerAccounts: false })
    const wrapper = await mount()

    expect(wrapper.find('button').exists()).toBe(false)
    expect(api.callsTo(LIKES)).toHaveLength(0)
  })

  it.each([false, true])('names the like button with only a visible count without parentheses (liked = %s)', async (liked) => {
    useUserStore().blogLikedPosts = liked ? [3] : []
    const texts = tree === 'default' ? componentTexts(likeSource, 'Like.vue') : componentTexts(websideLikeSource, 'Like.vue')
    const text = texts.t(liked ? 'liked' : 'like')
    const wrapper = await mount()
    for (const [likesCount, label, name] of [[4, '4', `${text}: 4`], [1, '1', `${text}: 1`], [0, '', text]] as const) {
      await wrapper.setProps({ likesCount })
      const button = wrapper.get('button')
      expect(button.text()).toBe(label)
      expect(button.attributes('aria-label')).toBe(name)
      expect(button.attributes('title')).toBe(name)
    }
  })
})
