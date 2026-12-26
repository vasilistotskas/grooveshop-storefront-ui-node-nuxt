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
 * typed, and what stands in a window or a page that closed is there when it opens
 * again in the same visit. It is kept in memory, never in the browser's storage.
 */
export function useStoreForm(form: () => UiPart | undefined) {
  const { t } = useStoreI18n('components/PageSection/Element/Form')
  const { locale } = useI18n({ useScope: 'global' })
  const { describe } = useApiError()
  const { trackLead } = useGA4()
  const { formatDate } = useShopDate()
  const nuxtApp = useNuxtApp()
  const route = useRoute()
  const source = useFormSource()

  const id = form()?.nodeId ?? ''
  const questions = computed(() => storeFormQuestions(form()?.elements))
  const values = reactive<Values>({})
  // Every field has its place from the start: what was typed before the page was live goes in it (`useKeepTypedBeforeHydration`).
  watch(questions, (asked) => {
    for (const { part } of asked) if (!Object.hasOwn(values, part.nodeId!)) values[part.nodeId!] = undefined
  }, { immediate: true, flush: 'sync' })

  // The browser's alone: the server has nothing to keep, and the page would carry it to everybody.
  const unsent = import.meta.client ? useState<Record<string, Values>>('store-forms-unsent', () => ({})) : undefined
  if (!nuxtApp.isHydrating) Object.assign(values, unsent?.value[id])

  const sending = ref(false)
  const sent = ref(false)
  const failure = shallowRef<StoreFormFailure>()
  const trap = ref('')
  let attempt: { said: string, answerId: string } | undefined

  onBeforeUnmount(() => {
    if (unsent) unsent.value[id] = sent.value ? {} : { ...toRaw(values) }
  })

  /** What Django would refuse, as `UForm` takes it. */
  function check(): FormError[] {
    const today = shopDay(new Date())
    return questions.value.flatMap((item) => {
      const problem = storeFormProblem(item, values[item.part.nodeId!], today)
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
    failure.value = undefined
    if (sending.value || sent.value) return []
    if (!from) {
      failure.value = { title: t('preview') }
      return []
    }
    const answers = storeFormAnswers(questions.value, values)
    const said = JSON.stringify(answers)
    if (attempt?.said !== said) attempt = { said, answerId: crypto.randomUUID() }
    const body: FormAnswerBody = { ...from, answerId: attempt.answerId, form: id, locale: locale.value, path: route.path, values: answers, trap: trap.value }
    sending.value = true
    try {
      await $api('/api/forms/answers', { method: 'POST', body })
      sent.value = true
    }
    catch (error) {
      const described = describe(error, { title: t('failed') })
      const refused = described.fieldErrors.flatMap(({ name, message }) => {
        const field = name.replace(/^values\./, '')
        return questions.value.some(({ part }) => part.nodeId === field) ? [{ name: field, message }] : []
      })
      if (described.code === CHANGED) await readAgain()
      if (refused.length === 0) {
        failure.value = described.code === CHANGED
          ? { title: t('changed.title'), description: t('changed.description') }
          : { title: described.title, description: described.unanswered ? t('again') : described.description, ...(described.code === FULL && { contact: true }) }
      }
      return refused
    }
    finally {
      sending.value = false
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

  return { questions, values, trap, sending, sent, failure, check, send }
}
