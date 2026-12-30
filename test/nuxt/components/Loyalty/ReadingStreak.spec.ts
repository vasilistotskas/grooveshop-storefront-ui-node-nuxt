import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import LoyaltyReadingStreak from '~/components/Loyalty/ReadingStreak.vue'
import source from '~/components/Loyalty/ReadingStreak.vue?raw'
import { createAsyncDataMock } from '~~/test/helpers/asyncData'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { makeReadingStreak, makeSummary } from '~~/test/fixtures/loyalty'
import type { CustomerLoyaltySummary, ReadingStreak } from '~~/shared/openapi/types.gen'

/**
 * The daily reading card of the loyalty page, one for every design (the
 * pages that draw it: `Storefront/Account/Loyalty.spec.ts`).
 */
const summary = createAsyncDataMock<CustomerLoyaltySummary>()
/** The write itself (its request) is `useLoyalty`'s, and specified there. */
const { setReadingBadge } = vi.hoisted(() => ({ setReadingBadge: vi.fn() }))
const toast = await vi.hoisted(async () => (await import('~~/test/helpers/toast')).createToastMock())

mockNuxtImport('useLoyalty', () => () => ({ fetchSummary: () => summary, setReadingBadge }))
mockNuxtImport('useToast', () => () => toast)

const texts = componentTexts(source, 'ReadingStreak.vue')

function seed(streak: ReadingStreak | null) {
  summary.data.value = makeSummary({ pointsBalance: 100, streak })
  summary.status.value = 'success'
}

beforeEach(() => {
  summary.reset()
  setReadingBadge.mockReset()
  toast.clear()
})

const mountCard = () => mountSuspended(LoyaltyReadingStreak, { route: false })
const toggle = (wrapper: VueWrapper) => wrapper.get('[role="switch"]')
const press = async (wrapper: VueWrapper) => {
  await toggle(wrapper).trigger('click')
  await flushPromises()
}
/** Every line of the card, in order. */
const lines = (wrapper: VueWrapper) => wrapper.findAll('h2, p').map(line => line.text())

const COPY = {
  el: {
    title: 'Καθημερινή ανάγνωση',
    progress: '3 από 7 ημέρες',
    reward: 'Διάβαζε ένα άρθρο την ημέρα για 7 ημέρες και κερδίζεις 50 πόντους.',
    grace: 'Σε κάθε σειρά μπορείς να χάσεις έως 1 ημέρα χωρίς να ξεκινήσεις από την αρχή.',
    longest: 'Η μεγαλύτερη σειρά σου: 5 ημέρες.',
    readToday: 'Η σημερινή σου ανάγνωση μέτρησε.',
    completed: 'Ολοκλήρωσες τη σειρά και οι πόντοι δόθηκαν. Νέα σειρά ξεκινά αύριο.',
    read: 'Διάβασε ένα άρθρο σήμερα',
    badge: 'Να φαίνεται το σήμα «Διαβάζω καθημερινά» δίπλα στα σχόλιά μου',
    note: 'Το βλέπουν όλοι όσοι διαβάζουν τα σχόλια, και μαζί ότι διαβάζεις συχνά εδώ.',
    href: '/blog',
  },
  en: {
    title: 'Daily reading',
    progress: '3 of 7 days',
    reward: 'Read one article a day for 7 days and you get 50 points.',
    grace: 'In each streak you can miss up to 1 day without starting again.',
    longest: 'Your longest streak: 5 days.',
    readToday: 'Today\'s reading is counted.',
    completed: 'You finished the streak and the points were given. A new one starts tomorrow.',
    read: 'Read an article today',
    badge: 'Show the badge “Διαβάζω καθημερινά” beside my comments',
    note: 'Everyone who reads the comments sees it, and can tell that you read here often.',
    href: '/en/blog',
  },
} as const

describe.each(['el', 'en'] as const)('Loyalty/ReadingStreak in %s', (locale) => {
  const copy = COPY[locale]

  beforeEach(async () => {
    await useNuxtApp().$i18n.setLocale(locale)
  })

  afterEach(async () => {
    await useNuxtApp().$i18n.setLocale('el')
  })

  it('says where the streak stands, what it gives and where to read', async () => {
    seed(makeReadingStreak({ days: 3, longest: 5 }))

    const wrapper = await mountCard()

    expect(lines(wrapper)).toEqual([copy.title, copy.progress, copy.longest, copy.reward, copy.grace, copy.note])
    const link = wrapper.get('a')
    expect(link.text()).toBe(copy.read)
    expect(link.attributes('href')).toBe(copy.href)
  })

  it('gives the progress bar its name and its figures', async () => {
    seed(makeReadingStreak({ days: 3 }))

    const bar = (await mountCard()).get('[role="progressbar"]')

    expect(bar.attributes('aria-label')).toBe(copy.progress)
    expect(bar.attributes('aria-valuenow')).toBe('3')
    expect(bar.attributes('aria-valuemax')).toBe('7')
  })

  it('says that today counts already, with no link', async () => {
    seed(makeReadingStreak({ readToday: true }))

    const wrapper = await mountCard()

    expect(lines(wrapper)).toContain(copy.readToday)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('says on the day of completion that the points were given', async () => {
    seed(makeReadingStreak({ days: 7, longest: 7, completed: true, readToday: true }))

    const wrapper = await mountCard()

    expect(lines(wrapper)).toContain(copy.completed)
    expect(lines(wrapper)).not.toContain(copy.readToday)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('asks before it shows the badge: the switch is off, with who sees it', async () => {
    seed(makeReadingStreak())

    const wrapper = await mountCard()

    expect(toggle(wrapper).attributes('aria-checked')).toBe('false')
    expect(wrapper.get('label').text()).toBe(copy.badge)
    const note = wrapper.get(`#${toggle(wrapper).attributes('aria-describedby')}`)
    expect(note.text()).toBe(copy.note)
  })
})

describe('Loyalty/ReadingStreak', () => {
  it.each([
    ['while the store has the reward off', () => seed(null)],
    ['before the summary has come', () => {}],
  ])('draws nothing %s', async (_case, arrange) => {
    arrange()

    const wrapper = await mountCard()

    expect(wrapper.find('section').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })

  it('writes plural forms for more forgiven days and one point', async () => {
    seed(makeReadingStreak({ graceDays: 2, points: 1, target: 1, days: 0, longest: 0 }))

    const wrapper = await mountCard()

    expect(lines(wrapper)).toEqual([
      'Καθημερινή ανάγνωση',
      '0 από 1 ημέρα',
      'Διάβαζε ένα άρθρο την ημέρα για 1 ημέρα και κερδίζεις 1 πόντο.',
      texts.t('grace', { days: '2 ημέρες' }),
      texts.t('badge.note'),
    ])
  })

  it('says nothing of forgiven days when none are, nor of a longest streak that is this one', async () => {
    seed(makeReadingStreak({ graceDays: 0, days: 3, longest: 3 }))

    const wrapper = await mountCard()

    expect(lines(wrapper)).toEqual([
      'Καθημερινή ανάγνωση',
      '3 από 7 ημέρες',
      'Διάβαζε ένα άρθρο την ημέρα για 7 ημέρες και κερδίζεις 50 πόντους.',
      texts.t('badge.note'),
    ])
  })

  it('keeps the bar full when the store has lowered the target under the run', async () => {
    seed(makeReadingStreak({ days: 9, longest: 9, target: 7 }))

    const bar = (await mountCard()).get('[role="progressbar"]')

    expect(bar.attributes('aria-valuenow')).toBe('7')
    expect(bar.attributes('aria-label')).toBe('9 από 7 ημέρες')
  })

  it('has no switch when the store named no badge', async () => {
    seed(makeReadingStreak({ badge: null }))

    const wrapper = await mountCard()

    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
    expect(lines(wrapper)).not.toContain(texts.t('badge.note'))
  })
})

describe('Loyalty/ReadingStreak badge switch', () => {
  it.each([
    ['on', false, true],
    ['off', true, false],
  ])('turns the badge %s with Django\'s answer, without a reload', async (_case, before, after) => {
    seed(makeReadingStreak({ showBadge: before }))
    setReadingBadge.mockResolvedValue(makeReadingStreak({ showBadge: after, days: 4, longest: 4 }))
    const wrapper = await mountCard()

    await press(wrapper)

    expect(setReadingBadge.mock.calls).toEqual([[after]])
    expect(toggle(wrapper).attributes('aria-checked')).toBe(String(after))
    // The whole answer replaces the streak; the rest of the summary stays.
    expect(lines(wrapper)).toContain('4 από 7 ημέρες')
    expect(summary.data.value).toEqual(makeSummary({
      pointsBalance: 100,
      streak: makeReadingStreak({ showBadge: after, days: 4, longest: 4 }),
    }))
    expect(toast.toasts.value).toEqual([])
  })

  it('stays where it was, and takes no second press, until the answer comes', async () => {
    seed(makeReadingStreak())
    let answer!: (streak: ReadingStreak) => void
    setReadingBadge.mockReturnValue(new Promise<ReadingStreak>((resolve) => {
      answer = resolve
    }))
    const wrapper = await mountCard()

    await press(wrapper)
    await press(wrapper)

    expect(setReadingBadge).toHaveBeenCalledTimes(1)
    expect(toggle(wrapper).attributes('aria-checked')).toBe('false')
    expect(toggle(wrapper).attributes('aria-disabled')).toBe('true')
    // Never `disabled`: that would drop the keyboard's focus.
    expect(toggle(wrapper).attributes('disabled')).toBeUndefined()

    answer(makeReadingStreak({ showBadge: true }))
    await flushPromises()

    expect(toggle(wrapper).attributes('aria-checked')).toBe('true')
    expect(toggle(wrapper).attributes('aria-disabled')).toBeUndefined()
  })

  it('tells a refusal with Django\'s own sentence and stays where it was', async () => {
    seed(makeReadingStreak())
    setReadingBadge.mockRejectedValue(Object.assign(new Error('403'), {
      statusCode: 403,
      data: { detail: 'Επιβεβαίωσε το email σου.', code: 'unverified_email' },
    }))
    const wrapper = await mountCard()

    await press(wrapper)

    expect(toast.toasts.value.map(({ id, title, description }) => ({ id, title, description }))).toEqual([{
      id: 'loyalty:readingBadge',
      title: 'Η επιλογή σου για το σήμα δεν αποθηκεύτηκε',
      description: 'Επιβεβαίωσε το email σου.',
    }])
    expect(toggle(wrapper).attributes('aria-checked')).toBe('false')
    expect(toggle(wrapper).attributes('aria-disabled')).toBeUndefined()

    setReadingBadge.mockResolvedValue(makeReadingStreak({ showBadge: true }))
    await press(wrapper)

    expect(toggle(wrapper).attributes('aria-checked')).toBe('true')
  })

  it.each([
    ['answer', () => Promise.resolve(makeReadingStreak({ showBadge: true }))],
    ['refusal', () => Promise.reject(new Error('gone'))],
  ])('leaves the next account alone when the %s arrives after a sign-out', async (_case, outcome) => {
    seed(makeReadingStreak())
    setReadingBadge.mockImplementation(async () => {
      useUserStore().clearAccountState()
      return outcome()
    })
    const wrapper = await mountCard()

    await press(wrapper)

    expect(summary.data.value).toEqual(makeSummary({ pointsBalance: 100, streak: makeReadingStreak() }))
    expect(toast.toasts.value).toEqual([])
  })
})
