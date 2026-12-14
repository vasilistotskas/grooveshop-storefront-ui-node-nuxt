/**
 * Tells the store's Meta Pixel that a shopper read a blog post: once per
 * post view, when the end of the text has entered the viewport AND the
 * reader has been on the post for `BLOG_READ_MIN_TIME_MS`, whichever comes
 * last. A new `postId` is a new view. Consent is the pixel's own
 * (`useMetaPixel`).
 *
 * Browser only: the server observes nothing and starts no timer. Call it
 * before the first `await` in a setup.
 */
export function useArticleRead(options: {
  /** An element right after the article's text, drawn by the design. */
  articleEnd: Readonly<Ref<HTMLElement | null>>
  postId: Readonly<Ref<number | null>>
  /** What the event says about the post, read when it is sent. */
  post: () => { title: string, category: string }
}) {
  const { trackBlogRead } = useMetaPixel()

  let endSeen = false
  let timeElapsed = false
  let sent = false

  const sendOnceRead = () => {
    if (sent || !endSeen || !timeElapsed) return
    sent = true
    const { title, category } = options.post()
    trackBlogRead({
      contentName: title,
      contentCategory: category || undefined,
      contentIds: [String(options.postId.value)],
    })
  }

  const observer = useIntersectionObserver(options.articleEnd, (entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    endSeen = true
    sendOnceRead()
  })

  const timer = useTimeoutFn(() => {
    timeElapsed = true
    sendOnceRead()
  }, BLOG_READ_MIN_TIME_MS, { immediate: false })

  onMounted(() => timer.start())

  watch(options.postId, () => {
    endSeen = false
    timeElapsed = false
    sent = false
    // A new observer reports where the end is now: one that stayed on
    // screen counts for the new post, and the last post's does not.
    observer.pause()
    observer.resume()
    timer.start()
  }, { flush: 'post' })
}
