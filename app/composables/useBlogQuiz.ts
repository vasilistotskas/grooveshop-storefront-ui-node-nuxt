/** What became of the points of a finished quiz. */
export type BlogQuizRewardState
  = | { status: 'sending' }
    | { status: 'answered', points: number, reason: BlogQuizReward['reason'] }
    | { status: 'failed', error: DescribedApiError }

/**
 * A post's quiz: the reader's answers, the score, and the points of a store
 * that gives them.
 *
 * The answers and the score live in this page's memory: no request of ours
 * carries them, no recorder reads them (`useRecordingHold`, held by the page)
 * and nothing is stored in the browser (the platform's privacy policy says that
 * they are not sent to the store). What is sent, once every question is answered, is
 * that the quiz of this post is finished: an empty request, only for a
 * signed-in customer, only in a store that gives points for it.
 *
 * Django decides whether it pays, once per account and post, so a second
 * tab, a second visit or a retry whose first answer was lost is safe to send.
 * The points are shown from its answer only.
 *
 * The request belongs to the account it was sent for: a sign-out, or another
 * account, drops the answer and what the page said of it. A reader whose
 * session arrives after the last question (a sign-in from the offer, or a
 * cached page that learns late who is reading) is sent then.
 */
export function useBlogQuiz(options: { postId: () => number, questions: () => readonly BlogQuizItem[] }) {
  const { loggedIn, user } = useSessionAfterHydration()
  const loyaltyOn = useStoreFeature('loyalty')
  const settings = useLoyaltySettings()
  // The editor's preview and a share link are no reader's visit.
  const builderSurface = useBuilderSurface()

  /** The option chosen for each question, by the question's id. */
  const answers = ref<Record<number, number>>({})
  const finished = ref(false)
  const reward = ref<BlogQuizRewardState>()

  const unanswered = computed(() => options.questions().filter(({ id }) => answers.value[id] === undefined))
  const score = computed(() => options.questions().filter(({ id, correct }) => answers.value[id] === correct).length)

  /** What the store gives for a quiz; `null` when it gives nothing, or it is not known. */
  const terms = computed(() => {
    const { quizPoints, quizDailyLimit } = settings.value ?? {}
    return loyaltyOn.value && !builderSurface && quizPoints && quizDailyLimit
      ? { points: quizPoints, dailyLimit: quizDailyLimit }
      : null
  })
  /** What a guest who finished is told an account would earn. */
  const offer = computed(() => finished.value && !loggedIn.value ? terms.value : null)

  // Each request, and each change of account, is a new turn: an answer that
  // comes back in another turn than it was asked in is nobody's.
  let turn = 0

  async function claim() {
    if (!finished.value || !loggedIn.value || !terms.value) return
    const asked = ++turn
    reward.value = { status: 'sending' }
    try {
      const { points, reason } = await $api<BlogQuizReward>(`/api/blog/posts/${options.postId()}/quiz/complete`, { method: 'POST' })
      if (asked === turn) reward.value = { status: 'answered', points, reason }
    }
    catch (error) {
      if (asked !== turn) return
      log.error({ action: 'blog:quizComplete', error })
      reward.value = { status: 'failed', error: describeApiError(error) }
    }
  }

  watch(() => user.value?.id, () => {
    turn++
    reward.value = undefined
    void claim()
  }, { flush: 'sync' })

  /** Shows the right answers, once every question has one; says whether it did. */
  function finish(): boolean {
    if (unanswered.value.length) return false
    finished.value = true
    void claim()
    return true
  }

  return { answers, unanswered, score, finished, finish, offer, reward, claim }
}
