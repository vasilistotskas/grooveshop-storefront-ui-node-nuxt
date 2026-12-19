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

const { toastAdd, loggedIn } = vi.hoisted(() => ({ toastAdd: vi.fn(), loggedIn: { value: true } }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
// The full surface: the app's auth plugin reads it at boot.
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(loggedIn.value),
  user: ref({ id: 7 }),
  session: ref({}),
  ready: ref(true),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

const LIKES = '/api/blog/comments/8/update-likes'

/** A route whose answers wait for `answer()`, which settles every call made so far. */
function held() {
  const calls: Array<(value: unknown) => void> = []
  return {
    handler: () => new Promise((resolve) => {
      calls.push(resolve)
    }),
    answer: () => calls.splice(0).forEach(resolve => resolve(null)),
  }
}

describe.each(trees(ButtonBlogCommentLike, WebsideButtonBlogCommentLike))('$tree Button/Blog/Comment/Like', ({ C }) => {
  beforeEach(() => {
    loggedIn.value = true
    useUserStore().blogLikedComments = []
  })

  const mount = () => mountSuspended(C, { route: false, props: { blogCommentId: 8, likesCount: 2 } })
  const click = async (wrapper: Awaited<ReturnType<typeof mount>>) => {
    const settled = wrapper.findComponent({ name: 'UButton' }).props('onClick')(new MouseEvent('click'))
    await flushPromises()
    return settled
  }

  it('likes the comment once Django accepts it', async () => {
    api.routes({ [LIKES]: null })
    const wrapper = await mount()

    await click(wrapper)

    expect(api.callsTo(LIKES)).toEqual([{ url: LIKES, options: expect.objectContaining({ method: 'POST' }) }])
    expect(useUserStore().blogLikedComments).toEqual([8])
    expect(wrapper.emitted('update')).toEqual([[{ blogCommentId: 8, liked: true }]])
  })

  it('unlikes a comment the reader already likes', async () => {
    api.routes({ [LIKES]: null })
    useUserStore().blogLikedComments = [8]
    const wrapper = await mount()

    await click(wrapper)

    expect(useUserStore().blogLikedComments).toEqual([])
    expect(wrapper.emitted('update')).toEqual([[{ blogCommentId: 8, liked: false }]])
  })

  it('shows Django\'s reason once and changes nothing when the toggle is refused', async () => {
    api.routes({ [LIKES]: failWith(429, { detail: 'Πολλά αιτήματα' }) })
    const wrapper = await mount()

    await expect(click(wrapper)).resolves.toBeUndefined()

    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: useNuxtApp().$i18n.t('error_occurred'), description: 'Πολλά αιτήματα', color: 'error' }))
    expect(useUserStore().blogLikedComments).toEqual([])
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
    likes.answer()
    await Promise.all([first, second])
    await flushPromises()

    expect(api.callsTo(LIKES)).toHaveLength(1)
    expect(useUserStore().blogLikedComments).toEqual([8])
    expect(wrapper.emitted('update')).toEqual([[{ blogCommentId: 8, liked: true }]])
  })

  // A shared device: the reader signs out while their click is out. Its
  // answer is theirs, not the next session's.
  it('writes nothing when the reader signed out before the toggle was answered', async () => {
    const likes = held()
    api.routes({ [LIKES]: likes.handler })
    const wrapper = await mount()
    const settled = click(wrapper)

    // What the auth plugin's sign-out does.
    useUserStore().clearAccountState()
    likes.answer()
    await settled
    await flushPromises()

    expect(useUserStore().blogLikedComments).toEqual([])
    expect(wrapper.emitted('update')).toBeUndefined()
  })

  it('asks a guest to sign in instead of calling Django', async () => {
    loggedIn.value = false
    const wrapper = await mount()

    await click(wrapper)

    expect(api.callsTo(LIKES)).toHaveLength(0)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
  })

  it('names the button with the count it shows (WCAG 2.5.3 Label in Name)', async () => {
    const wrapper = await mount()
    const button = wrapper.find('button')

    expect(button.text()).toContain('2')
    expect(button.attributes('aria-label')).toContain('2')
  })
})
