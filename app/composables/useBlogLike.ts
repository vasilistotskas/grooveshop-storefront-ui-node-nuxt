type Translate = ReturnType<typeof useI18n>['t']

/**
 * A like toggle: the signed-in shopper's click is sent to Django, and
 * only once Django accepted it do the like state and the parent's count
 * change. A refusal is one toast with Django's reason (never a rejection
 * out of the click handler: UButton hands one to Vue's error handler).
 *
 * An answer that comes back after the account changed (the shopper signed
 * out, maybe another signed in: the user store's `accountSession`) is the
 * old account's: it changes nothing and says nothing.
 */
async function toggleLike(options: {
  endpoint: string
  /** The action's id for the failure toast, so a repeated failure pulses one toast. */
  action: string
  /** The `log.error` action. */
  logAction: string
  t: Translate
  /** `useApiError().notify`, taken in setup scope by the caller. */
  notify: ReturnType<typeof useApiError>['notify']
  /** The user store's `accountSession`, taken in setup scope by the caller. */
  accountSession: () => number
  liked: boolean
  /** Applies the change once Django accepted it. */
  apply: (liked: boolean) => void
}) {
  const askedIn = options.accountSession()
  try {
    await $api(options.endpoint, { method: 'POST' })
  }
  catch (error) {
    if (options.accountSession() !== askedIn) return
    log.error({ action: options.logAction, error })
    options.notify(options.action, error, { title: options.t('error_occurred') })
    return
  }

  if (options.accountSession() !== askedIn) return
  options.apply(!options.liked)
}

/**
 * One like action at a time per button. Django's endpoint TOGGLES, so a
 * second one sent while the first is out (a double tap, or a tap while the
 * sign-in's own like is on its way) would undo it. A run asked for while
 * one is going is dropped: the one going does what the shopper asked.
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
 * A guest's tap sends no request: it opens the drawing's sign-in
 * (`signInOpen`, its `v-model` on the dialog), and the post is liked once
 * the shopper has signed in (`useSignInThen`). Django's endpoint TOGGLES,
 * so that like first asks whether the account already likes the post and,
 * if it does, only confirms it, sending no toggle: a sign-in must never
 * unlike. The answer decides, not what the store held before it. That like
 * and the shopper's taps go one at a time (`oneAtATime`),
 * and a lookup answered after the account changed does nothing.
 *
 * `offered`: a like is an account's, so a store without customer
 * accounts (`customerAccounts`) offers none. The drawing draws nothing
 * there: its sign-in would lead to routes that store answers 404.
 */
export function useBlogPostLike(options: {
  blogPostId: Ref<number>
  t: Translate
  onToggled: (payload: { blogPostId: number, liked: boolean }) => void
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

  const toggleLikeOfPost = () => toggleLike({
    endpoint: `/api/blog/posts/${blogPostId.value}/update-likes`,
    action: 'Post-Like',
    logAction: 'blog:postLike',
    t,
    notify,
    accountSession,
    liked: liked.value,
    apply: (nowLiked) => {
      options.onToggled({ blogPostId: blogPostId.value, liked: nowLiked })
      if (nowLiked) {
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

  const { open: signInOpen, ask: askToSignIn } = useSignInThen(() => exclusively(async () => {
    const askedIn = accountSession()
    let postIds: number[]
    try {
      ({ postIds } = await $api('/api/blog/posts/liked-posts', {
        method: 'POST',
        body: { postIds: [blogPostId.value] },
      }))
    }
    catch (error) {
      if (accountSession() !== askedIn) return
      log.error({ action: 'blog:postLikeLookup', error })
      notify('Post-Like', error, { title: t('error_occurred') })
      return
    }
    if (accountSession() !== askedIn) return
    // The lookup is the account's word on this post: the store takes it
    // exactly, a positive it held from an earlier answer included (the
    // others only add), and the like follows it.
    if (postIds.includes(blogPostId.value)) {
      if (!liked.value) addLikedPost(blogPostId.value)
      confirmLike()
    }
    else {
      removeLikedPost(blogPostId.value)
      await toggleLikeOfPost()
    }
  }))

  const toggle = async () => {
    if (!loggedIn.value) {
      askToSignIn()
      return
    }
    await exclusively(toggleLikeOfPost)
  }

  return { offered, liked, toggle, signInOpen }
}

/**
 * The like button of a blog comment. Shared like `useBlogPostLike`
 * (`Button/Blog/Comment/Like.vue` and the tenants' own).
 */
export function useBlogCommentLike(options: {
  blogCommentId: Ref<number>
  t: Translate
  onToggled: (payload: { blogCommentId: number, liked: boolean }) => void
}) {
  const { blogCommentId, t } = options
  const toast = useToast()
  const { notify } = useApiError()
  const { loggedIn } = useUserSession()
  const { blogCommentLiked, addLikedComment, removeLikedComment, accountSession } = useUserStore()

  const liked = computed(() => blogCommentLiked(blogCommentId.value))
  const exclusively = oneAtATime()

  const toggle = async () => {
    if (!loggedIn.value) {
      toast.add({
        title: t('not_authenticated'),
        color: 'error',
      })
      return
    }

    await exclusively(() => toggleLike({
      endpoint: `/api/blog/comments/${blogCommentId.value}/update-likes`,
      action: 'Comment-Like',
      logAction: 'blog:commentLike',
      t,
      notify,
      accountSession,
      liked: liked.value,
      apply: (nowLiked) => {
        options.onToggled({ blogCommentId: blogCommentId.value, liked: nowLiked })
        if (nowLiked) addLikedComment(blogCommentId.value)
        else removeLikedComment(blogCommentId.value)
      },
    }))
  }

  return { liked, toggle }
}
