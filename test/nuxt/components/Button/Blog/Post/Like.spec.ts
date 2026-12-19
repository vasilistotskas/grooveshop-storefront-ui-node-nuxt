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
    it('confirms a post the account already likes without unliking it', async () => {
      api.routes({ [LOOKUP]: { postIds: [3] }, [LIKES]: null })
      const wrapper = await tapAsGuest()

      await signIn()

      expect(api.callsTo(LIKES)).toEqual([])
      expect(useUserStore().blogLikedPosts).toEqual([3])
      expect(wrapper.emitted('update')).toBeUndefined()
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
