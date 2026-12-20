type Translate = ReturnType<typeof useI18n>['t']

/**
 * Sets the signed-in shopper's like state (`PUT` to like, `DELETE` to
 * unlike) on Django's idempotent endpoint, and only once Django accepts it
 * do the like state and the parent's count take the server's `userHasLiked`
 * and `likesCount`. A refusal is one toast with Django's reason (never a
 * rejection out of the click handler: UButton hands one to Vue's error
 * handler).
 *
 * An answer that comes back after the account changed (the shopper signed
 * out, maybe another signed in: the user store's `accountSession`) is the
 * old account's: it changes nothing and says nothing.
 */
async function sendLike(options: {
  endpoint: string
  method: 'PUT' | 'DELETE'
  /** The action's id for the failure toast, so a repeated failure pulses one toast. */
  action: string
  /** The `log.error` action. */
  logAction: string
  t: Translate
  /** `useApiError().notify`, taken in setup scope by the caller. */
  notify: ReturnType<typeof useApiError>['notify']
  /** The user store's `accountSession`, taken in setup scope by the caller. */
  accountSession: () => number
  /** Applies the server's answer once Django accepted it. */
  apply: (answer: BlogLikeResponse) => void
}) {
  const askedIn = options.accountSession()
  let answer: BlogLikeResponse
  try {
    answer = await $api<BlogLikeResponse>(options.endpoint, { method: options.method })
  }
  catch (error) {
    if (options.accountSession() !== askedIn) return
    log.error({ action: options.logAction, error })
    options.notify(options.action, error, { title: options.t('error_occurred') })
    return
  }

  if (options.accountSession() !== askedIn) return
  options.apply(answer)
}

/**
 * One like action at a time per button. A run asked for while one is going
 * (a double tap, or a tap while the sign-in's own like is on its way) is
 * dropped: the one going does what the shopper asked.
 */
function oneAtATime() {
  let running = false
  return async (work: () => Promise<void>) => {
    if (running) return
    running = true
    try {
      await work()
    }
    finally {
      running = false
    }
  }
}

/**
 * The like button of a blog post. Shared by every drawing of it
 * (`Button/Blog/Post/Like.vue` and the tenants' own), each passing its
 * own `t` so the words stay in its own messages.
 *
 * Sends `PUT /api/blog/posts/{id}/like` to like and `DELETE` to unlike,
 * and applies the server's `userHasLiked` and `likesCount`. A guest's tap
 * sends no request: it opens the drawing's sign-in (`signInOpen`, its
 * `v-model` on the dialog), and once the shopper has signed in
 * (`useSignInThen`) it sends `PUT`: if the account already liked the post,
 * Django succeeds without writing and the like is confirmed. That like and
 * the shopper's taps go one at a time (`oneAtATime`), and an answer that
 * arrives after the account changed does nothing.
 *
 * `offered`: a like is an account's, so a store without customer
 * accounts (`customerAccounts`) offers none. The drawing draws nothing
 * there: its sign-in would lead to routes that store answers 404.
 */
export function useBlogPostLike(options: {
  blogPostId: Ref<number>
  t: Translate
  onToggled: (payload: { blogPostId: number, liked: boolean, likesCount: number }) => void
}) {
  const { blogPostId, t } = options
  const toast = useToast()
  const { notify } = useApiError()
  const { loggedIn } = useUserSession()
  const { blogPostLiked, addLikedPost, removeLikedPost, accountSession } = useUserStore()

  const offered = useStoreFeature('customerAccounts')
  const liked = computed(() => blogPostLiked(blogPostId.value))
  const exclusively = oneAtATime()

  const confirmLike = () => toast.add({ title: t('added'), color: 'success' })

  const setPostLike = (wantLiked: boolean) => sendLike({
    endpoint: `/api/blog/posts/${blogPostId.value}/like`,
    method: wantLiked ? 'PUT' : 'DELETE',
    action: 'Post-Like',
    logAction: 'blog:postLike',
    t,
    notify,
    accountSession,
    apply: ({ userHasLiked, likesCount }) => {
      options.onToggled({ blogPostId: blogPostId.value, liked: userHasLiked, likesCount })
      if (userHasLiked) {
        addLikedPost(blogPostId.value)
        confirmLike()
      }
      else {
        removeLikedPost(blogPostId.value)
        toast.add({
          title: t('removed'),
          color: 'error',
        })
      }
    },
  })

  const { open: signInOpen, ask: askToSignIn } = useSignInThen(() => exclusively(() => setPostLike(true)))

  const toggle = async () => {
    if (!loggedIn.value) {
      askToSignIn()
      return
    }
    await exclusively(() => setPostLike(!liked.value))
  }

  return { offered, liked, toggle, signInOpen }
}

/**
 * The like button of a blog comment. Shared like `useBlogPostLike`
 * (`Button/Blog/Comment/Like.vue` and the tenants' own). Sends
 * `PUT /api/blog/comments/{id}/like` to like and `DELETE` to unlike,
 * applying the server's `userHasLiked` and `likesCount`. A guest's tap
 * opens the drawing's sign-in (`signInOpen`) and sends `PUT` once signed in.
 */
export function useBlogCommentLike(options: {
  blogCommentId: Ref<number>
  t: Translate
  onToggled: (payload: { blogCommentId: number, liked: boolean, likesCount: number }) => void
}) {
  const { blogCommentId, t } = options
  const { notify } = useApiError()
  const { loggedIn } = useUserSession()
  const { blogCommentLiked, addLikedComment, removeLikedComment, accountSession } = useUserStore()

  const liked = computed(() => blogCommentLiked(blogCommentId.value))
  const exclusively = oneAtATime()

  const setCommentLike = (wantLiked: boolean) => sendLike({
    endpoint: `/api/blog/comments/${blogCommentId.value}/like`,
    method: wantLiked ? 'PUT' : 'DELETE',
    action: 'Comment-Like',
    logAction: 'blog:commentLike',
    t,
    notify,
    accountSession,
    apply: ({ userHasLiked, likesCount }) => {
      options.onToggled({ blogCommentId: blogCommentId.value, liked: userHasLiked, likesCount })
      if (userHasLiked) addLikedComment(blogCommentId.value)
      else removeLikedComment(blogCommentId.value)
    },
  })

  const { open: signInOpen, ask: askToSignIn } = useSignInThen(() => exclusively(() => setCommentLike(true)))

  const toggle = async () => {
    if (!loggedIn.value) {
      askToSignIn()
      return
    }

    await exclusively(() => setCommentLike(!liked.value))
  }

  return { liked, toggle, signInOpen }
}
