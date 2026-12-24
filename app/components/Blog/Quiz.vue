<script lang="ts" setup>
/**
 * The quiz at the end of a post (`useBlogQuiz`): all its questions together,
 * then, at once, the score, each right answer and why. One component for every
 * design: it draws with tokens, and the page that mounts it gives it its box
 * and its own sign-in dialog (`signInOpen`).
 *
 * There is no `<form>`: a button pressed before the page is live, or Enter on
 * an option, would send the answers to the server in the address.
 */
const props = defineProps<{
  postId: number
  questions: BlogQuizItem[]
}>()

/** Whether the page's sign-in dialog is open. */
const signInOpen = defineModel<boolean>('signInOpen', { required: true })

const { t, n } = useStoreI18n('components/Blog/Quiz')
const localePath = useLocalePath()
const id = useId()

const { answers, unanswered, score, finished, finish, offer, reward, claim } = useBlogQuiz({
  postId: () => props.postId,
  questions: () => props.questions,
})

const groups = useTemplateRef<HTMLElement[]>('groups')
const result = useTemplateRef<HTMLElement>('result')

/** The questions still open when the reader asked for the answers, by number; it empties as they are answered. */
const askedTooSoon = ref(false)
const missing = computed(() => askedTooSoon.value
  ? props.questions.flatMap((question, index) => unanswered.value.includes(question) ? [index + 1] : [])
  : [])

const showAnswers = async () => {
  askedTooSoon.value = !finish()
  await nextTick()
  if (finished.value) {
    result.value?.focus()
    return
  }
  const first = missing.value[0]
  if (first) groups.value?.[first - 1]?.querySelector<HTMLElement>('[role="radio"]')?.focus()
}

/** What Django's answer means for the reader; nothing when the store gives no points after all. */
const rewardText = computed(() => {
  if (reward.value?.status === 'sending') return t('reward.sending')
  if (reward.value?.status !== 'answered') return ''
  const { points, reason } = reward.value
  if (reason === null) return t('reward.paid', { points: n(points) }, points)
  return reason === 'loyalty_off' || reason === 'no_points' ? '' : t(`reward.${reason}`)
})
/**
 * A session that ended without this tab hearing of it. The quiz only says so:
 * reading the session again would sign every open tab out, and the platform
 * then takes them all, this one too, to the home page.
 */
const signedOut = computed(() => reward.value?.status === 'failed' && reward.value.error.status === 401)
/** The refusal in Django's words; with no answer at all, ours: it is the connection, not the store. */
const failure = computed(() => {
  if (reward.value?.status !== 'failed') return null
  const { error } = reward.value
  if (signedOut.value) return { ...error, description: t('reward.signed_out') }
  return error.status === undefined ? { ...error, description: t('reward.no_answer') } : error
})
const needsVerifiedEmail = computed(() => reward.value?.status === 'answered' && reward.value.reason === 'unverified_email')

// The button goes away as it is pressed: the focus moves to what stays.
const askAgain = () => {
  result.value?.focus()
  void claim()
}

// The button that opened the dialog goes away with the sign-in, so the dialog
// has nothing to give the focus back to. It tries in a timer of its own as it
// closes, before this one.
watch(signInOpen, (open) => {
  if (!open && !offer.value && finished.value) setTimeout(() => result.value?.focus())
}, { flush: 'post' })
</script>

<template>
  <section
    :aria-labelledby="`${id}-title`"
    data-clarity-mask="true"
    class="flex flex-col gap-6"
  >
    <div class="flex flex-col gap-1">
      <h2
        :id="`${id}-title`"
        class="font-display text-2xl/tight font-bold text-highlighted"
      >
        {{ t('title') }}
      </h2>
      <p class="text-sm text-toned">
        {{ t('private') }}
      </p>
    </div>

    <template v-if="!finished">
      <div
        v-for="(question, index) in questions"
        :key="question.id"
        ref="groups"
        :lang="question.lang"
      >
        <URadioGroup
          v-model="answers[question.id]"
          :legend="`${index + 1}. ${question.question}`"
          :items="question.options.map((label, value) => ({ label, value }))"
          variant="card"
          color="neutral"
          size="lg"
          :ui="{
            fieldset: 'gap-y-2',
            legend: `
              mb-3 text-base font-semibold wrap-anywhere text-highlighted
            `,
            label: 'font-normal wrap-anywhere',
          }"
        />
      </div>

      <div class="flex flex-col items-start gap-3">
        <!-- In the page before its text, or it would not be announced. -->
        <p
          role="alert"
          class="font-semibold text-highlighted"
        >
          {{ missing.length ? t('missing', { numbers: missing.join(', ') }, missing.length) : '' }}
        </p>
        <UButton
          :label="t('show')"
          size="lg"
          color="neutral"
          class="min-h-11"
          @click="showAnswers"
        />
      </div>
    </template>

    <template v-else>
      <div class="flex flex-col items-start gap-3">
        <p
          ref="result"
          tabindex="-1"
          class="scroll-mt-28 text-lg font-bold text-highlighted outline-none"
        >
          {{ t('score', { score, total: questions.length }) }}
        </p>
        <!-- In the page before Django answers, so what it says is announced. -->
        <p
          role="status"
          class="
            text-toned
            empty:hidden
          "
        >
          {{ rewardText }}
        </p>
        <UButton
          v-if="needsVerifiedEmail"
          :to="localePath('account-email')"
          :label="t('verify_email')"
          color="neutral"
          variant="outline"
          class="min-h-11"
        />
        <template v-if="failure">
          <ApiErrorAlert
            :error="failure"
            :title="t('reward.failed')"
          />
          <UButton
            v-if="!signedOut"
            :label="t('retry')"
            color="neutral"
            variant="outline"
            class="min-h-11"
            @click="askAgain"
          />
        </template>
        <template v-if="offer">
          <p class="text-toned">
            {{ t('offer', { points: n(offer.points), limit: n(offer.dailyLimit) }, offer.points) }}
          </p>
          <UButton
            :label="t('sign_in')"
            color="neutral"
            variant="outline"
            class="min-h-11"
            @click="() => { signInOpen = true }"
          />
        </template>
      </div>

      <ol class="flex list-none flex-col gap-6 p-0">
        <li
          v-for="(question, index) in questions"
          :key="question.id"
          class="flex flex-col gap-3"
        >
          <h3
            :lang="question.lang"
            class="font-semibold wrap-anywhere text-highlighted"
          >
            {{ index + 1 }}. {{ question.question }}
          </h3>
          <ul class="flex list-none flex-col gap-2 p-0">
            <li
              v-for="(option, place) in question.options"
              :key="place"
              class="
                flex items-start gap-2.5 rounded-lg border border-default p-3
              "
              :class="place === question.correct && 'border-success'"
            >
              <UIcon
                v-if="place === question.correct"
                name="i-lucide-circle-check"
                class="mt-0.5 size-5 shrink-0 text-success"
                aria-hidden="true"
              />
              <UIcon
                v-else
                :name="place === answers[question.id] ? 'i-lucide-circle-x' : 'i-lucide-circle'"
                class="mt-0.5 size-5 shrink-0"
                :class="place === answers[question.id] ? 'text-error' : `
                  text-muted
                `"
                aria-hidden="true"
              />
              <span class="flex min-w-0 flex-col">
                <span
                  :lang="question.lang"
                  class="wrap-anywhere text-default"
                >{{ option }}</span>
                <span
                  v-if="place === question.correct || place === answers[question.id]"
                  class="text-sm font-semibold text-toned"
                >
                  {{ place !== question.correct ? t('mark.yours') : place === answers[question.id] ? t('mark.yours_right') : t('mark.right') }}
                </span>
              </span>
            </li>
          </ul>
          <p
            v-if="question.explanation"
            :lang="question.lang"
            class="wrap-anywhere whitespace-pre-line text-toned"
          >
            {{ question.explanation }}
          </p>
        </li>
      </ol>
    </template>
  </section>
</template>

<i18n lang="yaml">
el:
  title: Μικρό κουίζ
  private: Οι απαντήσεις σου δεν στέλνονται στο κατάστημα.
  show: Δες τις απαντήσεις
  missing: 'Απάντησε και στην ερώτηση {numbers}. | Απάντησε και στις ερωτήσεις {numbers}.'
  score: Βρήκες {score} από {total}
  mark:
    right: Σωστή απάντηση
    yours: Η απάντησή σου
    yours_right: Η απάντησή σου, σωστή
  offer: 'Οι πελάτες με λογαριασμό και επιβεβαιωμένο email κερδίζουν {points} πόντο για το κουίζ κάθε άρθρου, μία φορά, για έως {limit} κουίζ την ημέρα. | Οι πελάτες με λογαριασμό και επιβεβαιωμένο email κερδίζουν {points} πόντους για το κουίζ κάθε άρθρου, μία φορά, για έως {limit} κουίζ την ημέρα.'
  sign_in: Σύνδεση
  reward:
    sending: Ρωτάμε το κατάστημα για τους πόντους σου…
    paid: 'Κέρδισες {points} πόντο. | Κέρδισες {points} πόντους.'
    already_completed: Έχεις ήδη πάρει τους πόντους αυτού του κουίζ.
    unverified_email: Για να πάρεις πόντους, επιβεβαίωσε το email σου και κάνε ξανά το κουίζ.
    daily_limit: Έφτασες το όριο των κουίζ με πόντους για σήμερα. Κάνε ξανά αυτό το κουίζ άλλη μέρα για τους πόντους του.
    failed: Δεν μάθαμε αν πήρες τους πόντους
    signed_out: Η σύνδεσή σου έληξε. Για να πάρεις τους πόντους, φόρτωσε ξανά τη σελίδα, συνδέσου και κάνε ξανά το κουίζ.
    no_answer: Δεν ήρθε απάντηση. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.
  verify_email: Επιβεβαίωση email
  retry: Δοκίμασε ξανά
en:
  title: Quick quiz
  private: Your answers are not sent to the store.
  show: Show the answers
  missing: 'Answer question {numbers} too. | Answer questions {numbers} too.'
  score: You got {score} of {total}
  mark:
    right: Right answer
    yours: Your answer
    yours_right: Your answer, right
  offer: 'Customers with an account and a verified email earn {points} point for the quiz of each post, once, for up to {limit} a day. | Customers with an account and a verified email earn {points} points for the quiz of each post, once, for up to {limit} a day.'
  sign_in: Sign in
  reward:
    sending: Asking the store about your points…
    paid: 'You earned {points} point. | You earned {points} points.'
    already_completed: You already have the points of this quiz.
    unverified_email: To earn points, verify your email and take the quiz again.
    daily_limit: You reached today's limit of quizzes with points. Take this quiz again another day for its points.
    failed: We could not find out whether you got the points
    signed_out: Your sign-in has expired. To get the points, reload the page, sign in and take the quiz again.
    no_answer: No answer came back. Check your connection and try again.
  verify_email: Verify your email
  retry: Try again
</i18n>
