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
 * A reader likes or unlikes a post. The store's like state and the
 * parent's count change only once Django accepted the toggle; a refusal
 * is one toast carrying Django's `detail`, and the click handler settles
 * — UButton awaits it, so a rejection would reach Vue's error handler.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }))
// One session every caller shares (the button and the sign-in dialog read the
// same one), so a test can sign the reader in while the dialog is open.
const { loggedIn } = await vi.hoisted(async () => ({ loggedIn: (await import('vue')).ref(false) }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
// The full surface: the app's auth plugin reads it at boot.
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user: ref({ id: 7 }),
  session: ref({}),
  ready: ref(true),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

// A guest's click opens the design's lazy sign-in dialog: a module that
// loads after the test ends fails the environment teardown, so it is mocked
// by a stand-in that closes itself on sign-in, as the real one does.
vi.mock('~/components/Account/Login/FormModal.vue', async () => (await import('~~/test/helpers/signInDialog')).signInDialog('login-modal'))
vi.mock('~/components/variants/webside/Account/Login/FormModal.vue', async () => (await import('~~/test/helpers/signInDialog')).signInDialog('login-modal'))

const LIKES = '/api/blog/posts/3/update-likes'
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
    useUserStore().blogLikedPosts = []
    setTenant()
  })

  const mount = () => mountSuspended(C, { route: false, props: { blogPostId: 3, likesCount: 4 } })
  const click = async (wrapper: Awaited<ReturnType<typeof mount>>) => {
    const settled = wrapper.findComponent({ name: 'UButton' }).props('onClick')(new MouseEvent('click'))
    await flushPromises()
    return settled
  }

  it('likes the post once Django accepts it', async () => {
    api.routes({ [LIKES]: null })
    const wrapper = await mount()

    await click(wrapper)

    expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'POST' }) }])
    expect(useUserStore().blogLikedPosts).toEqual([3])
    expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true }]])
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
  })

  it('unlikes a post the reader already likes', async () => {
    api.routes({ [LIKES]: null })
    useUserStore().blogLikedPosts = [3]
    const wrapper = await mount()

    await click(wrapper)

    expect(useUserStore().blogLikedPosts).toEqual([])
    expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: false }]])
  })

  it('shows Django\'s reason once and changes nothing when the toggle is refused', async () => {
    api.routes({ [LIKES]: failWith(429, { detail: 'Πολλά αιτήματα' }) })
    const wrapper = await mount()

    await expect(click(wrapper)).resolves.toBeUndefined()

    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: useNuxtApp().$i18n.t('error_occurred'), description: 'Πολλά αιτήματα', color: 'error' }))
    expect(useUserStore().blogLikedPosts).toEqual([])
    expect(wrapper.emitted('update')).toBeUndefined()
  })

  // Django's endpoint toggles: a second tap sent while the first is out
  // would undo it.
  it('sends one toggle for a double tap', async () => {
    const likes = held()
    api.routes({ [LIKES]: likes.handler })
    const wrapper = await mount()

    const first = click(wrapper)
    const second = click(wrapper)
    await flushPromises()
    likes.answer(null)
    await Promise.all([first, second])
    await flushPromises()

    expect(api.callsTo(LIKES)).toHaveLength(1)
    expect(useUserStore().blogLikedPosts).toEqual([3])
    expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true }]])
    expect(toastAdd).toHaveBeenCalledTimes(1)
  })

  // A shared device: the reader signs out while their click is out. Its
  // answer is theirs, not the next session's.
  it.each([
    ['accepted', (likes: ReturnType<typeof held>) => likes.answer(null)],
    ['refused', (likes: ReturnType<typeof held>) => likes.fail(502)],
  ])('writes and says nothing when the reader signed out before the toggle was %s', async (_case, settle) => {
    const likes = held()
    api.routes({ [LIKES]: likes.handler })
    const wrapper = await mount()
    const settled = click(wrapper)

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

    it('likes the post once, with one toast, after they have signed in, and closes the sign-in', async () => {
      api.routes({ [LOOKUP]: { postIds: [] }, [LIKES]: null })
      const wrapper = await tapAsGuest()

      await signIn()

      expect(api.callsTo(LOOKUP)).toEqual([{ url: LOOKUP, options: expect.objectContaining({ method: 'POST', body: { postIds: [3] } }) }])
      expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'POST' }) }])
      expect(useUserStore().blogLikedPosts).toEqual([3])
      expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true }]])
      expect(toastAdd).toHaveBeenCalledTimes(1)
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
      expect(dialog(wrapper).exists()).toBe(false)
    })

    // Django's endpoint toggles: a like sent for a post the account already
    // likes would remove it.
    it.each([
      ['knew nothing of it', []],
      ['already held it', [3]],
    ])('confirms a post the account already likes without unliking it: the store %s', async (_, stored) => {
      api.routes({ [LOOKUP]: { postIds: [3] }, [LIKES]: null })
      const wrapper = await tapAsGuest()
      useUserStore().blogLikedPosts = stored

      await signIn()

      expect(api.callsTo(LIKES)).toEqual([])
      expect(useUserStore().blogLikedPosts).toEqual([3])
      expect(wrapper.emitted('update')).toBeUndefined()
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: 'Προστέθηκε στα αγαπημένα', color: 'success' })
    })

    // The store held the post as liked (an earlier answer, before the
    // reader unliked it elsewhere): the lookup is the account's word now.
    it('likes a post the store held as liked when the account says it does not', async () => {
      api.routes({ [LOOKUP]: { postIds: [] }, [LIKES]: null })
      const wrapper = await tapAsGuest()
      useUserStore().blogLikedPosts = [3]

      await signIn()

      expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'POST' }) }])
      expect(useUserStore().blogLikedPosts).toEqual([3])
      expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true }]])
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: 'Προστέθηκε στα αγαπημένα', color: 'success' })
    })

    it('says so once and likes nothing when it cannot ask whether the account likes the post', async () => {
      api.routes({ [LOOKUP]: failWith(502), [LIKES]: null })
      await tapAsGuest()

      await signIn()

      expect(api.callsTo(LIKES)).toEqual([])
      expect(toastAdd).toHaveBeenCalledTimes(1)
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: useNuxtApp().$i18n.t('error_occurred'), color: 'error' }))
    })

    // Django's endpoint toggles: a tap the reader makes while the sign-in's
    // own like is on its way would undo it.
    it('sends one like when they tap again while the sign-in\'s like is on its way', async () => {
      const lookup = held()
      const likes = held()
      api.routes({ [LOOKUP]: lookup.handler, [LIKES]: likes.handler })
      const wrapper = await tapAsGuest()
      await signIn()

      const tapped = click(wrapper)
      await flushPromises()
      lookup.answer({ postIds: [] })
      await flushPromises()
      likes.answer(null)
      await tapped
      await flushPromises()

      expect(api.callsTo(LIKES)).toHaveLength(1)
      expect(useUserStore().blogLikedPosts).toEqual([3])
      expect(wrapper.emitted('update')).toEqual([[{ blogPostId: 3, liked: true }]])
      expect(toastAdd).toHaveBeenCalledTimes(1)
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
    })

    // A shared device: the reader signs out while the sign-in's lookup is
    // out. Its answer is the signed-out account's: it restores none of its
    // likes, sends no like with whoever is signed in next, and says nothing.
    it.each([
      ['likes the post', (lookup: ReturnType<typeof held>) => lookup.answer({ postIds: [3] })],
      ['does not like the post', (lookup: ReturnType<typeof held>) => lookup.answer({ postIds: [] })],
      ['cannot be asked', (lookup: ReturnType<typeof held>) => lookup.fail(502)],
    ])('does nothing with a lookup that answers after they signed out: the account %s', async (_case, settle) => {
      const lookup = held()
      api.routes({ [LOOKUP]: lookup.handler, [LIKES]: null })
      const wrapper = await tapAsGuest()
      await signIn()

      // What the auth plugin's sign-out does.
      useUserStore().clearAccountState()
      loggedIn.value = false
      settle(lookup)
      await flushPromises()

      expect(api.callsTo(LOOKUP)).toHaveLength(1)
      expect(api.callsTo(LIKES)).toEqual([])
      expect(useUserStore().blogLikedPosts).toEqual([])
      expect(wrapper.emitted('update')).toBeUndefined()
      expect(toastAdd).not.toHaveBeenCalled()
    })

    it('likes nothing when they close the sign-in without signing in, nor when they sign in later', async () => {
      api.routes({ [LOOKUP]: { postIds: [] }, [LIKES]: null })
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

  it.each([false, true])('names the like button with only a visible count (liked = %s)', async (liked) => {
    useUserStore().blogLikedPosts = liked ? [3] : []
    const texts = tree === 'default' ? componentTexts(likeSource, 'Like.vue') : componentTexts(websideLikeSource, 'Like.vue')
    const text = texts.t(liked ? 'liked' : 'like')
    const withCount = (count: number) => texts.t('with_count', { text, count })
    const wrapper = await mount()
    for (const [likesCount, label, name] of [[4, '4', withCount(4)], [1, '1', withCount(1)], [0, '', text]] as const) {
      await wrapper.setProps({ likesCount })
      const button = wrapper.get('button')
      expect(button.text()).toBe(label)
      expect(button.attributes('aria-label')).toBe(name)
      expect(button.attributes('title')).toBe(name)
    }
  })
})
