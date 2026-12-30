/**
 * A post is read once per view: its end has been on screen AND the reader
 * has been there for the minimum time, in either order. The time counts
 * only while the page is visible.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, h, nextTick, ref, useTemplateRef } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { createViewportMock } from '~~/test/helpers/intersection'

const viewport = createViewportMock()

const postId = ref<number | null>(7)
/** The post each read was told for, in order. */
const reads: (number | null)[] = []
const onRead = () => {
  reads.push(postId.value)
}

const Page = defineComponent({
  setup() {
    useArticleRead({ articleEnd: useTemplateRef<HTMLElement>('end'), postId, onRead })
    return () => h('article', [h('div', { ref: 'end' })])
  },
})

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
  reads.length = 0
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
})

afterEach(async () => {
  await showPage('visible')
  vi.useRealTimers()
})

describe('useArticleRead', () => {
  it('tells of the read when the end is on screen and the time then runs out', async () => {
    const { end } = await open()
    viewport.enter(end)

    await wait(BLOG_READ_MIN_TIME_MS - 1)
    expect(reads).toEqual([])

    await wait(1)
    expect(reads).toEqual([7])
  })

  it('waits for the end however long the reader stays, then tells at once', async () => {
    const { end } = await open()

    await wait(BLOG_READ_MIN_TIME_MS * 6)
    expect(reads).toEqual([])

    viewport.enter(end)
    expect(reads).toEqual([7])
  })

  it('counts an end the reader reached and scrolled back from', async () => {
    const { end } = await open()
    viewport.enter(end)
    viewport.leave(end)

    await wait(BLOG_READ_MIN_TIME_MS)

    expect(reads).toEqual([7])
  })

  it('tells of one view once, however often the end comes back', async () => {
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS)

    viewport.leave(end)
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS)

    expect(reads).toEqual([7])
  })

  it('starts over for the next post: its own end and its own time', async () => {
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS)

    viewport.leave(end)
    postId.value = 8
    await nextTick()
    await wait(BLOG_READ_MIN_TIME_MS)
    expect(reads).toEqual([7])

    viewport.enter(end)
    expect(reads).toEqual([7, 8])
  })

  it('counts an end that is still on screen for the next post, after its time', async () => {
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS)

    postId.value = 8
    await nextTick()
    await wait(BLOG_READ_MIN_TIME_MS - 1)
    expect(reads).toEqual([7])

    await wait(1)
    expect(reads).toEqual([7, 8])
  })

  it('counts only the time the page is visible', async () => {
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS / 2)

    await showPage('hidden')
    await wait(BLOG_READ_MIN_TIME_MS * 6)
    expect(reads).toEqual([])

    await showPage('visible')
    await wait(BLOG_READ_MIN_TIME_MS / 2 - 1)
    expect(reads).toEqual([])
    await wait(1)
    expect(reads).toEqual([7])
  })

  it('starts the time of a post opened in a background tab when it is shown', async () => {
    await showPage('hidden')
    const { end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS * 6)
    expect(reads).toEqual([])

    await showPage('visible')
    await wait(BLOG_READ_MIN_TIME_MS - 1)
    expect(reads).toEqual([])
    await wait(1)
    expect(reads).toEqual([7])
  })

  it('tells nothing for a post left before its time', async () => {
    const { wrapper, end } = await open()
    viewport.enter(end)
    await wait(BLOG_READ_MIN_TIME_MS - 1)

    wrapper.unmount()
    await wait(BLOG_READ_MIN_TIME_MS)

    expect(reads).toEqual([])
  })
})
