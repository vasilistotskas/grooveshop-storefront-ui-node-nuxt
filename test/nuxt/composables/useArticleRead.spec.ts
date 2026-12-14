/**
 * A post is read once per view: its end has been on screen AND the reader
 * has been there for the minimum time, in either order. The time counts
 * only while the page is visible.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, h, nextTick, ref, useTemplateRef } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { createViewportMock } from '~~/test/helpers/intersection'

const { trackBlogRead } = vi.hoisted(() => ({ trackBlogRead: vi.fn() }))
mockNuxtImport('useMetaPixel', () => () => ({ trackBlogRead }))

const viewport = createViewportMock()

const postId = ref<number | null>(7)
const post = ref({ title: 'Οδηγός άνοιξης', category: 'Οδηγοί' })

const Page = defineComponent({
  setup() {
    useArticleRead({ articleEnd: useTemplateRef<HTMLElement>('end'), postId, post: () => post.value })
    return () => h('article', [h('div', { ref: 'end' })])
  },
})

const sent = (id: string, title = 'Οδηγός άνοιξης') => [
  { contentName: title, contentCategory: 'Οδηγοί', contentIds: [id] },
]

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

async function showPage(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
  await nextTick()
}

async function open() {
  const wrapper = await mountSuspended(Page, { route: false })
  const end = wrapper.find('article > div').element
  return { wrapper, end }
}

beforeEach(() => {
  viewport.reset()
  vi.stubGlobal('IntersectionObserver', viewport.Observer)
  postId.value = 7
  post.value = { title: 'Οδηγός άνοιξης', category: 'Οδηγοί' }
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
})

afterEach(async () => {
  await showPage('visible')
  vi.useRealTimers()
})

describe('useArticleRead', () => {
  it('sends the read when the end is on screen and the time then runs out', async () => {
    const { end } = await open()
    viewport.enter(end)

    await wait(BLOG_READ_MIN_TIME_MS - 1)
    expect(trackBlogRead.mock.calls).toEqual([])

    await wait(1)
    expect(trackBlogRead.mock.calls).toEqual([sent('7')])
  })

  it('waits for the end however long the reader stays, then sends at once', async () => {
    const { end } = await open()

    await wait(BLOG_READ_MIN_TIME_MS * 6)
    expect(trackBlogRead.mock.calls).toEqual([])

    viewport.enter(end)
    expect(trackBlogRead.mock.calls).toEqual([sent('7')])
  })

  it('counts an end the reader reached and scrolled back from', async () => {
    const { end } = await open()
    viewport.enter(end)
    viewport.leave(end)

    await wait(BLOG_READ_MIN_TIME_MS)

    expect(trackBlogRead.mock.calls).toEqual([sent('7')])
  })

  it('sends one view once, however often the end comes back', async () => {
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS)

    viewport.leave(end)
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS)

    expect(trackBlogRead.mock.calls).toEqual([sent('7')])
  })

  it('leaves out a category with no name', async () => {
    post.value = { title: 'Οδηγός άνοιξης', category: '' }
    const { end } = await open()
    viewport.enter(end)

    await wait(BLOG_READ_MIN_TIME_MS)

    expect(trackBlogRead.mock.calls).toEqual([
      [{ contentName: 'Οδηγός άνοιξης', contentCategory: undefined, contentIds: ['7'] }],
    ])
  })

  it('starts over for the next post: its own end and its own time', async () => {
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS)

    viewport.leave(end)
    postId.value = 8
    post.value = { title: 'Δεύτερο', category: 'Οδηγοί' }
    await nextTick()
    await wait(BLOG_READ_MIN_TIME_MS)
    expect(trackBlogRead.mock.calls).toEqual([sent('7')])

    viewport.enter(end)
    expect(trackBlogRead.mock.calls).toEqual([sent('7'), sent('8', 'Δεύτερο')])
  })

  it('counts an end that is still on screen for the next post, after its time', async () => {
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS)

    postId.value = 8
    await nextTick()
    await wait(BLOG_READ_MIN_TIME_MS - 1)
    expect(trackBlogRead.mock.calls).toEqual([sent('7')])

    await wait(1)
    expect(trackBlogRead.mock.calls).toEqual([sent('7'), sent('8')])
  })

  it('counts only the time the page is visible', async () => {
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS / 2)

    await showPage('hidden')
    await wait(BLOG_READ_MIN_TIME_MS * 6)
    expect(trackBlogRead).not.toHaveBeenCalled()

    await showPage('visible')
    await wait(BLOG_READ_MIN_TIME_MS / 2 - 1)
    expect(trackBlogRead).not.toHaveBeenCalled()
    await wait(1)
    expect(trackBlogRead.mock.calls).toEqual([sent('7')])
  })

  it('starts the time of a post opened in a background tab when it is shown', async () => {
    await showPage('hidden')
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS * 6)
    expect(trackBlogRead).not.toHaveBeenCalled()

    await showPage('visible')
    await wait(BLOG_READ_MIN_TIME_MS - 1)
    expect(trackBlogRead).not.toHaveBeenCalled()
    await wait(1)
    expect(trackBlogRead.mock.calls).toEqual([sent('7')])
  })

  it('sends nothing for a post left before its time', async () => {
    const { wrapper, end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS - 1)

    wrapper.unmount()
    await wait(BLOG_READ_MIN_TIME_MS)

    expect(trackBlogRead.mock.calls).toEqual([])
  })
})
