/**
 * Says when a shopper has read a blog post: once per post view, when the end
 * of the text has entered the viewport AND the page has been visible on the
 * post for `BLOG_READ_MIN_TIME_MS`, whichever comes last. A new `postId` is a
 * new view.
 *
 * Browser only: the server observes nothing and starts no timer. Call it
 * before the first `await` in a setup.
 */
export function useArticleRead(options: {
  /** An element right after the article's text, drawn by the design. */
  articleEnd: Readonly<Ref<HTMLElement | null>>
  postId: Readonly<Ref<number | null>>
  /** Whoever wants to know of a read, told then. */
  onRead: () => void
}) {
  let endSeen = false
  let timeElapsed = false
  let sent = false

  const sendOnceRead = () => {
    if (sent || !endSeen || !timeElapsed) return
    sent = true
    options.onRead()
  }

  const observer = useIntersectionObserver(options.articleEnd, (entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    endSeen = true
    sendOnceRead()
  })

  // The minimum time counts only while the page is visible: a post left
  // in a background tab has not been read. Hiding the tab holds the time
  // still to go, and showing it again runs the rest.
  const visibility = useDocumentVisibility()
  let remaining = BLOG_READ_MIN_TIME_MS
  let runningSince = 0
  const timer = useTimeoutFn(() => {
    timeElapsed = true
    sendOnceRead()
  }, () => remaining, { immediate: false })

  const run = () => {
    if (timeElapsed || visibility.value !== 'visible') return
    runningSince = performance.now()
    timer.start()
  }
  const hold = () => {
    if (!timer.isPending.value) return
    timer.stop()
    remaining = Math.max(remaining - (performance.now() - runningSince), 0)
  }

  watch(visibility, state => state === 'visible' ? run() : hold())
  onMounted(run)

  watch(options.postId, () => {
    endSeen = false
    timeElapsed = false
    sent = false
    // A new observer reports where the end is now: one that stayed on
    // screen counts for the new post, and the last post's does not.
    observer.pause()
    observer.resume()
    timer.stop()
    remaining = BLOG_READ_MIN_TIME_MS
    run()
  }, { flush: 'post' })
}
