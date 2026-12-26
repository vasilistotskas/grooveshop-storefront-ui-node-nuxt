import type { FormError } from '@nuxt/ui'
import type { FormAnswerBody } from '~~/shared/schemas/body/formAnswer'

/** Why a form was not sent, in words, where no field of it is what is wrong. */
export interface StoreFormFailure {
  title: string
  description?: string
  /** The store can take no more answers this way: it is told so with the way to its contact page. */
  contact?: true
}

type Values = Record<string, StoreFormValue>

/** A form as a visitor left it, or has it in front of them. */
interface OpenForm {
  values: Values
  /** What was last sent, and the id it went under. */
  attempt?: { said: string, answerId: string }
  sending: boolean
  sent: boolean
  failure?: StoreFormFailure
}

/** The store would not have room for the answer, whoever sends it. */
const FULL = 'form_answers_full'
/** The form was published again, too long ago for the one on the page to be answered. */
const CHANGED = 'form_changed'

/**
 * A form of a page while a visitor fills it in: what they gave (`values`, by
 * the id of the field), and the sending of it (`docs/builder/forms.md` in
 * Django), apart from its drawing (`PageSection/Element/Form`).
 *
 * One press is one answer, however often it is pressed: one goes at a time, and
 * the same answers go under the same id until Django says it has them, so a
 * send whose answer never came (504) is sent again without a second row.
 * Answers that were changed since go under an id of their own: Django would take
 * them for the ones it has and keep the old.
 *
 * Nothing typed is lost: a refusal leaves it, the fields a refusal names are
 * `refused`, a form that changed meanwhile is read again in place, under what was
 * typed, and a window or a page that closed opens again in the same visit as it
 * was left: what was typed with the id it went under, a send on its way, and why
 * one was refused. Django's yes ends it, whether the form is still there or not,
 * and so does a sign-out (`plugins/auth.ts`). It is kept in memory, never in the
 * browser's storage.
 *
 * `unread` names the fields that show something the browser gives no value of.
 */
export function useStoreForm(form: () => UiPart | undefined, { t, unread }: { t: ReturnType<typeof useI18n>['t'], unread: () => readonly string[] }) {
  const { locale } = useI18n({ useScope: 'global' })
  const { describe } = useApiError()
  const { trackLead } = useGA4()
  const { formatDate } = useShopDate()
  const nuxtApp = useNuxtApp()
  const route = useRoute()
  const source = useFormSource()

  const id = form()?.nodeId ?? ''
  const questions = computed(() => storeFormQuestions(form()?.elements))
  const trap = ref('')

  // The browser's alone: the server has nothing to keep, and the page would carry it to everybody.
  const open = import.meta.client ? useState<Record<string, OpenForm> | undefined>(STORE_FORMS_STATE, () => ({})) : ref<Record<string, OpenForm>>()
  // One form per page it stands on: a template's is another one on every product and post, and a page made from another holds the same ids.
  const key = computed(() => `${source()?.document ?? ''}#${id}@${route.path}`)
  const kept = (): OpenForm => {
    open.value ??= {}
    open.value[key.value] ??= { values: {}, sending: false, sent: false }
    return open.value[key.value]!
  }
  const current = shallowRef(kept())
  // Another page under the same form, or taken away under the visitor who signed out: the next one starts anew. One that was sent stays, for its thanks.
  watch([key, () => open.value?.[key.value]], ([page, left], [before]) => {
    if (page !== before || (!left && !current.value.sent)) current.value = kept()
  }, { flush: 'sync' })
  const values = computed(() => current.value.values)

  // Every field has its place from the start, where what was typed before the page was live goes (`useKeepTypedBeforeHydration`), and no choice the form no longer offers.
  watch([questions, values], ([asked, given]) => {
    for (const { type, part } of asked) given[part.nodeId!] = storeFormOffered({ type, part }, given[part.nodeId!])
  }, { immediate: true, flush: 'sync' })
  /** Something is filled in, whoever is looking at it by now. */
  const filled = computed(() => storeFormFilled(questions.value, values.value))

  /** What Django would refuse, as `UForm` takes it. */
  function check(): FormError[] {
    const today = shopDay(new Date())
    const halfGiven = unread()
    return questions.value.flatMap((item) => {
      if (halfGiven.includes(item.part.nodeId!)) return [{ name: item.part.nodeId!, message: t(`problem.${item.type === 'input_time' ? 'half_time' : 'half_date'}`) }]
      const problem = storeFormProblem(item, values.value[item.part.nodeId!], today)
      if (!problem) return []
      const { code, limit } = problem
      const said = item.type === 'input_date' && limit !== undefined ? formatDate(limit, { dateStyle: 'long' }) : limit ?? ''
      return [{ name: item.part.nodeId!, message: t(`problem.${code}`, { limit: said }, typeof limit === 'number' ? limit : 1) }]
    })
  }

  /** The page's sections read again: a page is cached for everybody, what this asks is not. */
  const readAgain = () => refreshNuxtData(Object.keys(nuxtApp.payload.data).filter(key => key.startsWith(BUILDER_PAGE_DATA)))

  /** Sends it, and answers the fields Django refused, if any. */
  async function send(): Promise<FormError[]> {
    const from = source()
    // The one that is sent and the page it stood on, whatever stands here when its answer comes.
    const mine = current.value
    const place = key.value
    if (mine.sending || mine.sent) return []
    mine.failure = undefined
    if (!from) {
      mine.failure = { title: t('preview') }
      return []
    }
    const answers = storeFormAnswers(questions.value, mine.values)
    const said = JSON.stringify(answers)
    if (mine.attempt?.said !== said) mine.attempt = { said, answerId: crypto.randomUUID() }
    const body: FormAnswerBody = { ...from, answerId: mine.attempt.answerId, form: id, locale: locale.value, path: route.path, values: answers, trap: trap.value }
    mine.sending = true
    try {
      await $api('/api/forms/answers', { method: 'POST', body })
      mine.sent = true
      if (open.value?.[place] === mine) Reflect.deleteProperty(open.value, place)
    }
    catch (error) {
      const described = describe(error, { title: t('failed') })
      const refused = described.fieldErrors.flatMap(({ name, message }) => {
        const field = name.replace(/^values\./, '')
        return questions.value.some(({ part }) => part.nodeId === field) ? [{ name: field, message }] : []
      })
      if (described.code === CHANGED) await readAgain()
      if (refused.length === 0) {
        mine.failure = described.code === CHANGED
          ? { title: t('changed.title'), description: t('changed.description') }
          : { title: described.title, description: described.unanswered ? t('again') : described.description, ...(described.code === FULL && { contact: true }) }
      }
      return refused
    }
    finally {
      mine.sending = false
    }
    try {
      trackLead()
    }
    catch {
      // The answer is kept: a tag that fails must not say otherwise.
      log.warn('forms', 'Could not report a sent form to GA4')
    }
    return []
  }

  return {
    questions, values, filled, trap, check, send,
    sending: computed(() => current.value.sending),
    sent: computed(() => current.value.sent),
    failure: computed(() => current.value.failure),
  }
}
