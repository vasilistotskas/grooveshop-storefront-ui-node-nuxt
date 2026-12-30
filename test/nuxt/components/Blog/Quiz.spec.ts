import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Quiz from '~/components/Blog/Quiz.vue'
import source from '~/components/Blog/Quiz.vue?raw'
import type { BlogQuizReward } from '~~/shared/openapi/types.gen'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The quiz of a post: answered in the page, scored at once, and its points
 * asked of Django with an empty request, only for a signed-in customer of a
 * store that gives them.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const session = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { user: ref<{ id: number } | null>(null), fetch: vi.fn(() => Promise.resolve()) }
})
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: computed(() => session.user.value !== null),
  user: session.user,
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: session.fetch,
  clear: () => Promise.resolve(),
}))
const surface = vi.hoisted(() => ({ current: null as string | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)

const { t } = componentTexts(source, 'Quiz.vue')
const COMPLETE = '/api/blog/posts/7/quiz/complete'
const QUESTIONS: BlogQuizItem[] = [
  { id: 1, lang: 'el', question: 'Τι μετρά το mAh;', options: ['Ισχύ', 'Χωρητικότητα'], correct: 1, explanation: 'Είναι φορτίο.' },
  { id: 2, lang: 'en', question: 'How many ports?', options: ['One', 'Two', 'Three'], correct: 0, explanation: '' },
]

let wrapper: VueWrapper

/** Django: the store's settings, and what `COMPLETE` answers. */
function serve(complete: BlogQuizReward | (() => Promise<unknown>), { points = 10, limit = 1 } = {}) {
  api.routes({
    '/api/settings/public': { values: makePublicValues({ loyaltyQuizPoints: points, loyaltyQuizDailyLimit: limit }) },
    [COMPLETE]: complete,
    '/api/*': {},
  })
}
/** A request nobody has answered yet, and the way to answer each. */
function pending() {
  const answers: Array<(reward: BlogQuizReward) => void> = []
  serve(() => new Promise((resolve) => {
    answers.push(resolve)
  }))
  return answers
}

async function mountQuiz() {
  clearNuxtData([STORE_SETTINGS_KEY])
  wrapper = await mountSuspended(Quiz, { route: false, attachTo: document.body, props: { postId: 7, questions: QUESTIONS, signInOpen: false } })
  await flushPromises()
}

const radios = () => wrapper.findAll('[role="radio"]')
const button = (label: string) => wrapper.findAll('button').find(item => item.text() === label)
const choose = async (...places: number[]) => {
  for (const place of places) await radios()[place]!.trigger('click')
}
/** Both answered, the first right and the second wrong, and the answers asked for. */
const finish = async () => {
  await choose(1, 3)
  await button(t('show'))!.trigger('click')
  await flushPromises()
}
const status = () => wrapper.get('[role="status"]').text()

beforeEach(() => {
  session.user.value = null
  session.fetch.mockImplementation(() => Promise.resolve())
  surface.current = null
  setTenant()
  setTenantFeatures({ loyalty: true })
  serve({ points: 10, reason: null })
})

describe('Blog/Quiz, answering', () => {
  it('names each question\'s group, in the language it is written in', async () => {
    await mountQuiz()

    expect(wrapper.findAll('fieldset').map(group => [group.get('legend').text(), group.element.closest('[lang]')?.getAttribute('lang')])).toEqual([
      ['1. Τι μετρά το mAh;', 'el'],
      ['2. How many ports?', 'en'],
    ])
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('says which question is left, moves there, and shows no answer yet', async () => {
    await mountQuiz()
    await choose(0)
    await button(t('show'))!.trigger('click')

    expect(wrapper.get('[role="alert"]').text()).toBe(t('missing', { numbers: '2' }, 1))
    expect(document.activeElement).toBe(radios()[2]!.element)
    expect(wrapper.text()).not.toContain('Είναι φορτίο.')
    // Answering it takes the message away.
    await choose(2)
    expect(wrapper.get('[role="alert"]').text()).toBe('')
  })

  it('scores at once, focuses the score, and says in words which option was right and which was chosen', async () => {
    await mountQuiz()
    await finish()

    expect(document.activeElement?.textContent?.trim()).toBe(t('score', { score: 1, total: 2 }))
    expect(wrapper.findAll('ol > li').map(question => question.findAll('ul > li').map(option => option.text()))).toEqual([
      ['Ισχύ', `Χωρητικότητα${t('mark.yours_right')}`],
      [`One${t('mark.right')}`, `Two${t('mark.yours')}`, 'Three'],
    ])
    expect(wrapper.text()).toContain('Είναι φορτίο.')
  })
})

describe('Blog/Quiz, a guest', () => {
  it('is told after the quiz what an account earns, and nothing is sent', async () => {
    await mountQuiz()
    expect(wrapper.text()).not.toContain(t('offer', { points: '10', limit: '1' }, 10))
    await finish()

    expect(wrapper.text()).toContain(t('offer', { points: '10', limit: '1' }, 10))
    expect(api.callsTo(COMPLETE)).toEqual([])
    await button(t('sign_in'))!.trigger('click')
    expect(wrapper.emitted('update:signInOpen')).toEqual([[true]])
  })

  it.each([
    ['gives no points', { points: 0 }, true],
    ['rewards no quiz a day', { limit: 0 }, true],
    ['has no loyalty programme', {}, false],
  ])('is offered nothing where the store %s, and neither is a customer sent', async (_case, settings, loyalty) => {
    setTenantFeatures({ loyalty })
    serve({ points: 10, reason: null }, settings)
    await mountQuiz()
    await finish()
    expect(button(t('sign_in'))).toBeUndefined()

    session.user.value = { id: 1 }
    await flushPromises()
    expect(api.callsTo(COMPLETE)).toEqual([])
    expect(status()).toBe('')
  })

  it('who signs in after the last question gets the points then', async () => {
    await mountQuiz()
    await finish()
    session.user.value = { id: 1 }
    await flushPromises()

    expect(api.callsTo(COMPLETE)).toEqual([{ url: COMPLETE, options: { method: 'POST' } }])
    expect(status()).toBe(t('reward.paid', { points: '10' }, 10))
    expect(button(t('sign_in'))).toBeUndefined()
  })
})

describe('Blog/Quiz, a customer', () => {
  beforeEach(() => {
    session.user.value = { id: 1 }
  })

  it('is told of points only by Django\'s answer, and only that the quiz is finished is sent', async () => {
    const answers = pending()
    await mountQuiz()
    expect(wrapper.text()).not.toContain('10')
    await finish()

    expect(status()).toBe(t('reward.sending'))
    answers[0]!({ points: 1, reason: null })
    await flushPromises()
    expect(status()).toBe(t('reward.paid', { points: '1' }, 1))
    // No body, no query: nothing of the answers.
    expect(api.callsTo(COMPLETE)).toEqual([{ url: COMPLETE, options: { method: 'POST' } }])
  })

  it.each(['already_completed', 'unverified_email', 'daily_limit'] as const)('is told why there are none: %s', async (reason) => {
    serve({ points: 0, reason })
    await mountQuiz()
    await finish()

    expect(status()).toBe(t(`reward.${reason}`))
    expect(wrapper.findAll('a').map(link => link.attributes('href'))).toEqual(reason === 'unverified_email' ? ['/account/email'] : [])
  })

  it.each(['loyalty_off', 'no_points'] as const)('is told nothing of points the store no longer gives: %s', async (reason) => {
    serve({ points: 0, reason })
    await mountQuiz()
    await finish()

    expect(status()).toBe('')
  })

  it('keeps the result when the request gets no answer, and can send it again', async () => {
    serve(() => Promise.reject(new TypeError('Failed to fetch')))
    await mountQuiz()
    await finish()

    expect(wrapper.get('[role="alert"]').text()).toContain(t('reward.failed'))
    // Nobody answered, so it does not say that the store failed.
    expect(wrapper.get('[role="alert"]').text()).toContain(t('reward.no_answer'))
    expect(wrapper.text()).toContain(t('score', { score: 1, total: 2 }))

    serve({ points: 0, reason: 'already_completed' })
    await button(t('retry'))!.trigger('click')
    await flushPromises()
    expect(status()).toBe(t('reward.already_completed'))
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    // The button is gone; the reader is not lost with it.
    expect(document.activeElement?.textContent?.trim()).toBe(t('score', { score: 1, total: 2 }))
    expect(api.callsTo(COMPLETE)).toHaveLength(2)
  })

  it('is told Django\'s own reason when it refuses', async () => {
    serve(failWith(404, { detail: 'Αυτό το άρθρο δεν έχει κουίζ.', code: 'quiz_not_found' }))
    await mountQuiz()
    await finish()

    expect(wrapper.get('[role="alert"]').text()).toContain('Αυτό το άρθρο δεν έχει κουίζ.')
  })

  // Reading the session again would sign every tab out and leave the page.
  it('whose session ended is told so, and the app\'s session is left alone', async () => {
    serve(failWith(401))
    await mountQuiz()
    session.fetch.mockClear()
    await finish()

    expect(wrapper.get('[role="alert"]').text()).toContain(t('reward.signed_out'))
    expect(button(t('retry'))).toBeUndefined()
    expect(wrapper.text()).toContain(t('score', { score: 1, total: 2 }))
    expect(session.fetch).not.toHaveBeenCalled()
  })

  it('who signs out before the answer sees none of it, nor does the next account', async () => {
    const replies = pending()
    await mountQuiz()
    await finish()
    session.user.value = null
    await flushPromises()
    replies[0]!({ points: 10, reason: null })
    await flushPromises()
    expect(status()).toBe('')
    expect(button(t('sign_in'))).toBeDefined()

    session.user.value = { id: 2 }
    await flushPromises()
    replies[1]!({ points: 0, reason: 'daily_limit' })
    await flushPromises()
    expect(status()).toBe(t('reward.daily_limit'))
  })

  it.each(['canvas', 'share'])('sends nothing from a page builder preview (%s)', async (current) => {
    surface.current = current
    await mountQuiz()
    await finish()

    expect(api.callsTo(COMPLETE)).toEqual([])
  })
})
