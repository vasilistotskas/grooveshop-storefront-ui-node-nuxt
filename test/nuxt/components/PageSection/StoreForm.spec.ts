import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import PageSectionElement from '~/components/PageSection/Element.vue'
import OpenWindow from '~/components/PageSection/Action/OpenWindow.vue'
import StoreForm from '~/components/PageSection/Element/Form.vue'
import { failWith } from '~~/test/helpers/api'
import { drawnByTheServer, fillBeforeHydration } from '~~/test/helpers/hydration'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * A form a store made, as a visitor meets it and sends it (`docs/builder/forms.md`
 * in Django): what is said, what is sent, and that nothing typed is lost,
 * whatever comes back.
 */
const surface = vi.hoisted(() => ({ current: null as 'canvas' | 'share' | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
const { trackLead, refreshNuxtData, holds } = vi.hoisted(() => ({ trackLead: vi.fn(), refreshNuxtData: vi.fn((_keys: string[]) => Promise.resolve()), holds: [] as (() => boolean)[] }))
mockNuxtImport('useGA4', () => () => ({ trackLead }))
const { settings } = vi.hoisted(() => ({ settings: { value: null as { formAnswersRetentionDays?: number } | null } }))
mockNuxtImport('useStoreSettings', () => () => ({ values: settings }))
mockNuxtImport('refreshNuxtData', () => refreshNuxtData)
/** Who the tab knows to be signed in, and who the browser's cookie says when it is asked again. */
const shopper = await vi.hoisted(async () => {
  const { computed, ref } = await import('vue')
  const user = ref<{ id: number } | null>(null)
  return { user, cookie: null as { id: number } | null, loggedIn: computed(() => user.value !== null) }
})
mockNuxtImport('useUserSession', () => () => ({
  user: shopper.user,
  loggedIn: shopper.loggedIn,
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => {
    shopper.user.value = shopper.cookie
    return Promise.resolve()
  },
  clear: () => Promise.resolve(),
}))
mockNuxtImport('useRecordingHold', () => () => ({ held: { value: false }, holdWhile: (active: () => boolean) => holds.push(active) }))

const URL = '/api/forms/answers'
const field = (type: string, nodeId: string, part: Partial<UiPart> = {}): ElementItem => ({ type, part: { nodeId, label: nodeId, ...part } })
const items = (...labels: string[]) => labels.map(label => ({ nodeId: `id-${label}`, label }))
const FIELDS = [
  field('input', 'name', { label: 'Το όνομά σας', required: true, autocomplete: 'name' }),
  field('input', 'email', { label: 'Email', type: 'email' }),
  field('checkbox', 'news', { label: 'Να με καλέσετε' }),
]
const PART: UiPart = { nodeId: 'form_1', name: 'Μέσα στο κατάστημα', purpose: 'Για να σας απαντήσουμε.', elements: FIELDS, submitButton: { nodeId: 'form_1-submitButton', label: 'Στείλτε το' } }
const SOURCE = { document: 'page:quote', version: 7 }

/** The form of a page, which can be published anew under it (`shown`). */
async function mountForm(part: Partial<UiPart> = {}, source: typeof SOURCE | null = SOURCE, route = '/quote?key=secret') {
  const shown = shallowRef<{ part: UiPart, source: typeof SOURCE | null }>({ part: { ...PART, ...part }, source })
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      provideFormSource(() => shown.value.source ?? undefined)
      const drawn = computed(() => shown.value.part)
      return () => h(StoreForm, { part: drawn.value })
    },
  }), { route, attachTo: document.body })
  await flushPromises()
  return Object.assign(wrapper, { shown })
}
type Mounted = Awaited<ReturnType<typeof mountForm>>

const input = (wrapper: Mounted, name: string) => wrapper.find<HTMLInputElement>(`[name="${name}"]`)
const press = async (wrapper: Mounted) => {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  await flushPromises()
}
const sent = () => api.callsTo(URL).map(({ options }) => options.body)
const alert = (wrapper: Mounted) => wrapper.find('[role="alert"]').exists() ? wrapper.find('[role="alert"]').text() : undefined
const wrong = (wrapper: Mounted) => wrapper.findAll('[data-slot="error"]').map(node => node.text())
let mounted: Mounted | undefined
const form = async (...given: Parameters<typeof mountForm>) => mounted = await mountForm(...given)

beforeEach(() => {
  setTenant({ schemaName: 'test', assetsDomain: '' })
  surface.current = null
  shopper.user.value = null
  shopper.cookie = null
  settings.value = { formAnswersRetentionDays: 365 }
  holds.length = 0
  useState(STORE_FORMS_STATE).value = {}
  api.routes({ [URL]: (_url: string, { body }: { body: { answerId: string } }) => ({ answerId: body.answerId }) })
})
afterEach(() => {
  vi.useRealTimers()
  mounted?.unmount()
  mounted = undefined
})

describe('what a visitor is told', () => {
  it('the words of each field, that it is required, what the answers are for and where the privacy policy is; never the form\'s own name', async () => {
    const wrapper = await form()
    expect(wrapper.findAll('label').map(label => label.text().replaceAll(/\s+/g, ' '))).toEqual(['Το όνομά σας (υποχρεωτικό)', 'Email', 'Να με καλέσετε'])
    expect(input(wrapper, 'name').attributes()).toMatchObject({ autocomplete: 'name', required: '', type: 'text', maxlength: '500' })
    expect(input(wrapper, 'email').attributes()).toMatchObject({ autocomplete: 'email', type: 'email' })
    expect(wrapper.text()).toContain('Για να σας απαντήσουμε.')
    expect(wrapper.find('a').attributes('href')).toBe('/privacy-policy')
    expect(wrapper.find('button[type="submit"]').text()).toBe('Στείλτε το')
    expect(wrapper.html()).not.toContain('Μέσα στο κατάστημα')
  })

  it('a question with its answers in sight is a group named by it, and an answer that need not be given can be taken back', async () => {
    const wrapper = await form({ elements: [
      field('radio_group', 'topic', { label: 'Τι αφορά;', description: 'Μία απάντηση', items: items('Στέγη', 'Επισκευή') }),
      field('checkbox_group', 'extras', { label: 'Τι άλλο;', required: true, items: items('Α', 'Β') }),
    ] })
    await vi.waitFor(() => expect(wrapper.findAll('[role="radio"]')).toHaveLength(2))
    await vi.waitFor(() => expect(wrapper.findAll('legend')).toHaveLength(2))
    expect(wrapper.findAll('legend').map(legend => legend.text().replaceAll(/\s+/g, ' '))).toEqual(['Τι αφορά;Μία απάντηση', 'Τι άλλο; (υποχρεωτικό)'])

    await wrapper.findAll('[role="radio"]')[1]!.trigger('click')
    await wrapper.findAll('[role="checkbox"]')[0]!.trigger('click')
    await press(wrapper)
    expect(sent()[0].values).toEqual({ topic: 'id-Επισκευή', extras: ['id-Α'] })
  })

  it.each([[365, 'Κρατάμε τις απαντήσεις για 365 ημέρες.'], [1, 'Κρατάμε τις απαντήσεις για 1 ημέρα.'], [0, 'Κρατάμε τις απαντήσεις χωρίς χρονικό όριο.']])('for how long an answer is kept, by the store\'s own setting (%i), between why it is asked and the privacy policy', async (formAnswersRetentionDays, said) => {
    settings.value = { formAnswersRetentionDays }
    const wrapper = await form()
    expect(wrapper.find('a').element.parentElement!.textContent!.trim().replaceAll(/\s+/g, ' ')).toBe(`Για να σας απαντήσουμε. ${said} Πολιτική απορρήτου`)
  })

  it('where to read for how long, where the settings could not be read, and is sent as ever', async () => {
    settings.value = null
    const wrapper = await form()
    expect(wrapper.find('a').element.parentElement!.textContent!.trim().replaceAll(/\s+/g, ' ')).toBe('Για να σας απαντήσουμε. Για πόσο κρατάμε τις απαντήσεις το γράφει η πολιτική απορρήτου. Πολιτική απορρήτου')
    await input(wrapper, 'name').setValue('Μαρία')
    await press(wrapper)
    expect(sent()).toHaveLength(1)
  })

  it('a notice between the fields has the look a free section gives it', async () => {
    const wrapper = await form({ elements: [{ type: 'alert', part: { nodeId: 'a', title: 'Κλειστά τον Αύγουστο' } }, ...FIELDS] })
    await vi.waitFor(() => expect(wrapper.text()).toContain('Κλειστά τον Αύγουστο'))
    const free = await mountSuspended(PageSectionElement, { props: { type: 'alert', part: { nodeId: 'a', title: 'Κλειστά τον Αύγουστο' }, look: FREE_LOOKS.alert }, route: false })
    await vi.waitFor(() => expect(free.find('[data-slot="root"]').exists()).toBe(true))
    const lookOf = (classes: string[]) => classes.filter(name => /^(?:bg|ring|text)-/.test(name)).toSorted()
    expect(lookOf(wrapper.find('form [data-slot="title"]').element.closest('[data-slot="root"]')!.className.split(/\s+/))).toEqual(lookOf(free.find('[data-slot="root"]').classes()))
  })

  it('keeps the page from being loaded again while it is on its way', async () => {
    const { held } = usePageHold()
    const { promise, resolve } = Promise.withResolvers<unknown>()
    api.routes({ [URL]: () => promise })
    const wrapper = await form({ elements: [field('radio_group', 'topic', { items: items('Στέγη') })] })
    await vi.waitFor(() => expect(wrapper.findAll('[role="radio"]')).toHaveLength(1))
    await wrapper.find('[role="radio"]').trigger('click')
    expect(held.value).toBe(false)
    await press(wrapper)
    expect([sent().length, held.value]).toEqual([1, true])
    resolve({})
    await flushPromises()
    expect(held.value).toBe(false)
  })

  it('an answer can be taken back before it is sent', async () => {
    const wrapper = await form({ elements: [field('radio_group', 'topic', { items: items('Στέγη') })] })
    await vi.waitFor(() => expect(wrapper.findAll('[role="radio"]')).toHaveLength(1))
    await wrapper.find('[role="radio"]').trigger('click')
    await wrapper.findAll('button').find(button => button.text() === 'Καθαρισμός')!.trigger('click')
    await press(wrapper)
    expect(sent()[0].values).toEqual({})
  })

  it('a day from today on, once the page is live, in the browser\'s own calendar', async () => {
    vi.setSystemTime(new Date('2026-12-26T21:59:00Z'))
    const wrapper = await form({ elements: [field('input_date', 'day', { fromToday: true, maxValue: '2027-12-31' }), field('input_time', 'hour', { minValue: '09:00' })] })
    expect(input(wrapper, 'day').attributes()).toMatchObject({ type: 'date', min: '2026-12-26', max: '2027-12-31' })
    expect(input(wrapper, 'hour').attributes()).toMatchObject({ type: 'time', min: '09:00' })
    await input(wrapper, 'day').setValue('2026-12-25')
    await press(wrapper)
    expect(wrong(wrapper)).toEqual(['Διάλεξε από 26 Δεκεμβρίου 2026 και μετά.'])
    vi.useRealTimers()
  })

  it('a year of two digits is asked for whole, where the browser reads the year 27', async () => {
    const wrapper = await form({ elements: [field('input_date', 'day')] })
    await input(wrapper, 'day').setValue('0027-04-03')
    await press(wrapper)
    expect(wrong(wrapper)).toEqual(['Γράψε το έτος με τέσσερα ψηφία.'])
    expect(sent()).toEqual([])
  })

  it.each([['input_date', 'Η ημερομηνία δεν είναι ολόκληρη ή δεν υπάρχει.'], ['input_time', 'Η ώρα δεν είναι ολόκληρη.']])('of a %s with a part missing, which a script reads as empty, that it is not whole, though it need not be given', async (type, said) => {
    const wrapper = await form({ elements: [field(type, 'when')] })
    const half = vi.spyOn(input(wrapper, 'when').element, 'validity', 'get').mockReturnValue({ badInput: true } as ValidityState)
    await press(wrapper)
    expect(wrong(wrapper)).toEqual([said])
    expect(document.activeElement).toBe(input(wrapper, 'when').element)
    expect(sent()).toEqual([])

    half.mockRestore()
    await press(wrapper)
    expect(sent()).toHaveLength(1)
  })

  it('that it takes nothing yet, until the page is live', async () => {
    const page = await drawnByTheServer(StoreForm, { part: PART })
    const button = page.container.querySelector<HTMLButtonElement>('[type="submit"]')!
    const late = page.container.querySelector('[data-form-late]')!
    expect(button.disabled).toBe(true)
    expect(late.textContent!.trim().replaceAll(/\s+/g, ' ')).toBe('Η φόρμα αργεί να φορτώσει και δεν μπορεί ακόμα να σταλεί. Επικοινώνησε με το κατάστημα')
    expect(late.querySelector('a')!.getAttribute('href')).toBe('/contact')
    await page.takeOver()
    expect(button.disabled).toBe(false)
    expect(page.container.querySelector('[data-form-late]')).toBeNull()
    page.remove()
  })

  it('a form the store closed shows, and takes nothing', async () => {
    const wrapper = await form({ disabled: true })
    expect(wrapper.text()).toContain('Η φόρμα δεν δέχεται απαντήσεις αυτή τη στιγμή.')
    expect(input(wrapper, 'name').attributes('disabled')).toBeDefined()
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
  })
})

describe('sending', () => {
  it('names the published document, the page without its query, and each answer by its field; then thanks, with the focus on it', async () => {
    const wrapper = await form({ thanks: 'Θα σας πάρουμε αύριο.' })
    await input(wrapper, 'name').setValue(' Μαρία ')
    await wrapper.find('[role="checkbox"]').trigger('click')
    await press(wrapper)

    expect(sent()).toEqual([{ ...SOURCE, answerId: expect.stringMatching(/^[\da-f-]{36}$/), form: 'form_1', locale: 'el', path: '/quote', values: { name: ' Μαρία ', news: true }, trap: '', customer: null }])
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('[role="status"]').text()).toBe('Θα σας πάρουμε αύριο.')
    expect(document.activeElement).toBe(wrapper.find('[role="status"]').element)
  })

  it('says what is wrong under its field and goes to it, and sends nothing', async () => {
    const wrapper = await form()
    await input(wrapper, 'email').setValue('maria')
    await press(wrapper)
    expect(wrong(wrapper)).toEqual(['Συμπλήρωσε αυτό το πεδίο.', 'Γράψε ένα έγκυρο email.'])
    expect(input(wrapper, 'name').attributes('aria-invalid')).toBe('true')
    expect(document.getElementById(input(wrapper, 'name').attributes('aria-describedby')!)!.textContent).toContain('Συμπλήρωσε')
    expect(document.activeElement).toBe(input(wrapper, 'name').element)
    expect(sent()).toEqual([])
  })

  it('tells it at the press and from then on as it is typed, never as a field is left: a line that comes or goes takes the button from under the press', async () => {
    const wrapper = await form()
    const email = input(wrapper, 'email')
    const type = async (text: string) => {
      email.element.value = text
      await email.trigger('input')
      await vi.advanceTimersByTimeAsync(400)
    }
    const leave = async () => {
      await email.trigger('change')
      await email.trigger('blur')
      await flushPromises()
    }
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await input(wrapper, 'name').setValue('Μαρία')
    await type('maria')
    await leave()
    expect(wrong(wrapper)).toEqual([])

    await press(wrapper)
    expect(wrong(wrapper)).toEqual(['Γράψε ένα έγκυρο email.'])
    await type('maria@example.com')
    expect(wrong(wrapper)).toEqual([])
  })

  it.each([['radio_group', '[role="radio"]'], ['checkbox_group', '[role="checkbox"]'], ['input_rating', '[role="radio"], button']])('goes to the first answer of a %s that must be answered', async (type, answer) => {
    const wrapper = await form({ elements: [field(type, 'topic', { required: true, ...(type !== 'input_rating' && { items: items('Στέγη', 'Επισκευή') }) })] })
    await vi.waitFor(() => expect(wrapper.findAll(answer).length).toBeGreaterThan(1))
    await press(wrapper)
    expect(document.activeElement).toBe(wrapper.find(answer).element)
  })

  it('is one however often it is pressed', async () => {
    let done!: (answer: unknown) => void
    api.routes({ [URL]: () => new Promise(resolve => done = resolve) })
    const wrapper = await form()
    await input(wrapper, 'name').setValue('Μαρία')
    await press(wrapper)
    await press(wrapper)
    expect(wrapper.find('button[type="submit"]').text()).toBe('Αποστολή…')
    done({})
    await flushPromises()
    expect(sent()).toHaveLength(1)
  })

  it('hands on what a program wrote in the field nobody meets, which no keyboard and no screen reader reaches', async () => {
    const wrapper = await form()
    const trap = wrapper.find<HTMLInputElement>('input[name="fax_extension"]')
    expect(trap.element.closest('[inert][aria-hidden="true"]')).not.toBeNull()
    expect(trap.attributes()).toMatchObject({ tabindex: '-1', autocomplete: 'off' })
    await trap.setValue('spam')
    await input(wrapper, 'name').setValue('Μαρία')
    await press(wrapper)
    expect(sent()[0].trap).toBe('spam')
  })

  it.each(['canvas', 'share'] as const)('sends nothing from a preview (%s), also while it shows the published page, and says so', async (on) => {
    surface.current = on
    const wrapper = await form()
    await input(wrapper, 'name').setValue('Μαρία')
    await press(wrapper)
    expect(alert(wrapper)).toBe('Αυτή είναι προεπισκόπηση. Η φόρμα στέλνει μόνο από τη δημοσιευμένη σελίδα.')
    expect(sent()).toEqual([])
  })
})

describe('when Django does not take it', () => {
  const refused = async (status: number, data?: unknown, part: Partial<UiPart> = {}) => {
    api.routes({ [URL]: failWith(status, data) })
    const wrapper = await form(part)
    await input(wrapper, 'name').setValue('Μαρία')
    await press(wrapper)
    return wrapper
  }
  const DETAIL = 'Τα λόγια του Django.'

  it('puts what a field is refused for under it, and goes there', async () => {
    const wrapper = await refused(400, { values: { email: [DETAIL] }, code: 'invalid', fields: { values: { email: [{ message: DETAIL, code: 'invalid' }] } } })
    expect(wrong(wrapper)).toEqual([DETAIL])
    expect(document.activeElement).toBe(input(wrapper, 'email').element)
    expect(alert(wrapper)).toBeUndefined()
    expect(input(wrapper, 'name').element.value).toBe('Μαρία')
  })

  it.each([
    [400, 'unknown_field', { code: 'unknown_field', fields: { values: { gone: [{ message: DETAIL, code: 'unknown_field' }] } } }],
    [404, 'form_not_found', { detail: DETAIL, code: 'form_not_found' }],
    [409, 'form_closed', { detail: DETAIL, code: 'form_closed' }],
    [413, 'answer_too_large', { detail: DETAIL, code: 'answer_too_large' }],
    [429, 'throttled', { detail: DETAIL, code: 'throttled' }],
  ])('says so above the button at %i %s, with the focus on it, and keeps what was typed', async (status, _, data) => {
    const wrapper = await refused(status, data)
    expect(alert(wrapper)).toBe(`Η φόρμα δεν στάλθηκε${DETAIL}`)
    expect(document.activeElement).toBe(wrapper.find('[role="alert"]').element)
    expect(input(wrapper, 'name').element.value).toBe('Μαρία')
    expect(trackLead).not.toHaveBeenCalled()
  })

  it('leads to the contact page when the store can keep no more', async () => {
    const wrapper = await refused(503, { detail: DETAIL, code: 'form_answers_full' })
    expect(wrapper.find('[role="alert"] a').attributes('href')).toBe('/contact')
  })

  it('reads a form that changed again in place, and keeps what was typed for the one it became', async () => {
    // Where a form may stand: on the page, and around its footer.
    Object.assign(useNuxtApp().payload, { data: { 'builder-page-quote-el': {}, 'builder-navigation-el': {}, 'store-settings': {} } })
    refreshNuxtData.mockImplementation(async () => {
      const [first, second] = FIELDS
      mounted!.shown.value = { part: { ...PART, elements: [first!, { ...second!, part: { ...second!.part, nodeId: 'mail2' } }] }, source: { ...SOURCE, version: 8 } }
      await nextTick()
    })
    const wrapper = await form()
    await input(wrapper, 'name').setValue('Μαρία')
    api.routes({ [URL]: failWith(409, { detail: DETAIL, code: 'form_changed' }) })
    await press(wrapper)
    expect(alert(wrapper)).toContain('Η φόρμα άλλαξε όσο τη συμπλήρωνες')
    expect(refreshNuxtData.mock.calls).toEqual([[['builder-page-quote-el', 'builder-navigation-el']]])
    expect(input(wrapper, 'name').element.value).toBe('Μαρία')

    api.routes({})
    await press(wrapper)
    expect(sent()).toHaveLength(2)
    expect(sent()[1]).toMatchObject({ version: 8, values: { name: 'Μαρία' } })
  })

  it('does not call an answer that never came a failure: the same goes again under the same id, what was changed under its own', async () => {
    const slow = () => {
      throw Object.assign(new Error('Gateway Timeout'), { status: 504, request: URL, options: { method: 'POST' } })
    }
    api.routes({ [URL]: slow })
    const wrapper = await form()
    await input(wrapper, 'name').setValue('Μαρία')
    await press(wrapper)
    expect(alert(wrapper)).toContain('Το ελέγχουμε ακόμα')
    expect(alert(wrapper)).toContain('δεν θα καταχωριστεί δεύτερη φορά')
    await press(wrapper)
    await input(wrapper, 'name').setValue('Μαρία Π.')
    await press(wrapper)
    const [first, again, changed] = sent().map(({ answerId }) => answerId)
    expect(again).toBe(first)
    expect(changed).not.toBe(first)
  })
})

describe('what was typed', () => {
  it('before the page was live is there, a day with it', async () => {
    const elements = [field('input', 'name'), field('textarea', 'message'), field('input_date', 'day')]
    const typed = { name: 'Μαρία', message: 'Θέλω\nστέγη', day: '2027-03-04' }
    expect(await fillBeforeHydration(StoreForm, typed, { part: { ...PART, elements } })).toEqual(typed)
  })

  it('is there when the form comes back in the same visit, and gone once it was sent', async () => {
    const first = await mountForm()
    await input(first, 'name').setValue('Μαρία')
    first.unmount()
    const second = await mountForm()
    expect(input(second, 'name').element.value).toBe('Μαρία')
    await press(second)
    second.unmount()
    expect(input(await form(), 'name').element.value).toBe('')
  })

  it('goes again under the same id from a window that was closed after an answer that never came', async () => {
    api.routes({ [URL]: () => {
      throw Object.assign(new Error('Gateway Timeout'), { status: 504, request: URL, options: { method: 'POST' } })
    } })
    const first = await mountForm()
    await input(first, 'name').setValue('Μαρία')
    await press(first)
    first.unmount()
    const wrapper = await form()
    expect(alert(wrapper)).toContain('δεν θα καταχωριστεί δεύτερη φορά')
    await press(wrapper)
    expect(sent()).toHaveLength(2)
    expect(sent()[1].answerId).toBe(sent()[0].answerId)
  })

  describe('in a form that was closed while it was on its way', () => {
    let done!: (answer: unknown) => void
    beforeEach(async () => {
      api.routes({ [URL]: () => new Promise(resolve => done = resolve) })
      const first = await mountForm()
      await input(first, 'name').setValue('Μαρία')
      await press(first)
      first.unmount()
    })

    it('is gone once Django has it, though no form is there to hear it: the next to open it is thanked, once, and then finds a new one', async () => {
      done({})
      await flushPromises()
      expect(JSON.stringify(useState(STORE_FORMS_STATE).value)).not.toContain('Μαρία')
      const thanked = await mountForm()
      expect(thanked.find('[role="status"]').text()).toContain('Σε ευχαριστούμε.')
      expect(input(thanked, 'name').exists()).toBe(false)
      thanked.unmount()
      expect(input(await form(), 'name').element.value).toBe('')
    })

    it('is still on its way where the form opens again before, and thanked for there', async () => {
      const wrapper = await form()
      expect(wrapper.find('button[type="submit"]').text()).toBe('Αποστολή…')
      await press(wrapper)
      done({})
      await flushPromises()
      expect(wrapper.find('[role="status"]').exists()).toBe(true)
      expect(sent()).toHaveLength(1)
    })
  })

  describe('in a form of a template, which stands on every product', () => {
    const on = (product: number) => [{}, { document: 'template:product', version: 7 }, `/products/${product}/roof`] as const

    it('is another form on each: the same words go under an id of their own after an answer that never came on the first', async () => {
      api.routes({ [URL]: () => {
        throw Object.assign(new Error('Gateway Timeout'), { status: 504, request: URL, options: { method: 'POST' } })
      } })
      const first = await mountForm(...on(1))
      await input(first, 'name').setValue('Μαρία')
      await press(first)
      first.unmount()
      const second = await mountForm(...on(2))
      expect([input(second, 'name').element.value, alert(second)]).toEqual(['', undefined])
      await input(second, 'name').setValue('Μαρία')
      await press(second)
      second.unmount()
      const again = await form(...on(1))
      expect(input(again, 'name').element.value).toBe('Μαρία')
      await press(again)

      const [one, two, back] = sent()
      expect([one, two, back].map(({ path }) => path)).toEqual(['/products/1/roof', '/products/2/roof', '/products/1/roof'])
      expect(two.answerId).not.toBe(one.answerId)
      expect(back.answerId).toBe(one.answerId)
    })

    it('waits and is thanked for where it was sent, and not on the product opened meanwhile', async () => {
      let done!: (answer: unknown) => void
      api.routes({ [URL]: () => new Promise(resolve => done = resolve) })
      const first = await mountForm(...on(1))
      await input(first, 'name').setValue('Μαρία')
      await press(first)
      first.unmount()
      const second = await form(...on(2))
      expect(second.find('button[type="submit"]').text()).toBe('Στείλτε το')
      done({})
      await flushPromises()
      expect(second.find('[role="status"]').exists()).toBe(false)
      expect(input(second, 'name').element.value).toBe('')
      second.unmount()
      expect((await form(...on(1))).find('[role="status"]').exists()).toBe(true)
    })

    it('takes no refusal along to the next one, where one form is drawn on through both, and has it again on its own', async () => {
      const REFUSAL = 'Όχι αυτό.'
      api.routes({ [URL]: failWith(400, { values: { email: [REFUSAL] }, code: 'invalid', fields: { values: { email: [{ message: REFUSAL, code: 'invalid' }] } } }) })
      const wrapper = await form(...on(1))
      await input(wrapper, 'name').setValue('Μαρία')
      await input(wrapper, 'email').setValue('maria@example.com')
      await press(wrapper)
      expect(wrong(wrapper)).toEqual([REFUSAL])

      const seen = []
      for (const product of [2, 1]) {
        await useRouter().push(`/products/${product}/roof`)
        await flushPromises()
        seen.push([input(wrapper, 'email').element.value, wrong(wrapper)])
      }
      expect(seen).toEqual([['', []], ['maria@example.com', [REFUSAL]]])
    })

    it('stays on its product where one form is drawn on through both', async () => {
      const wrapper = await form(...on(1))
      await input(wrapper, 'name').setValue('Μαρία')
      await useRouter().push('/products/2/roof')
      await flushPromises()
      expect(input(wrapper, 'name').element.value).toBe('')
      await useRouter().push('/products/1/roof')
      await flushPromises()
      expect(input(wrapper, 'name').element.value).toBe('Μαρία')
    })

    it('is thanked for back on its product, once, where one form is drawn on through both and the answer came on the other', async () => {
      let done!: (answer: unknown) => void
      api.routes({ [URL]: () => new Promise(resolve => done = resolve) })
      const wrapper = await form(...on(1))
      await input(wrapper, 'name').setValue('Μαρία')
      await press(wrapper)
      const thanked = []
      for (const product of [2, 1, 2, 1]) {
        await useRouter().push(`/products/${product}/roof`)
        await flushPromises()
        if (!thanked.length) done({})
        await flushPromises()
        thanked.push(wrapper.find('[role="status"]').exists())
      }
      expect(thanked).toEqual([false, true, false, false])
    })
  })

  describe('in a form around the footer, which every page has', () => {
    const FOOTER = { document: 'group:footer', version: 3 }
    const go = async (path: string) => {
      await useRouter().push(path)
      await flushPromises()
    }

    it('goes on with the visitor, who is thanked on the page they are on by now and keeps their place on it; the next page has a new one', async () => {
      let done!: (answer: unknown) => void
      api.routes({ [URL]: () => new Promise(resolve => done = resolve) })
      const wrapper = await form({}, FOOTER, '/quote')
      await input(wrapper, 'name').setValue('Μαρία')
      await press(wrapper)
      await go('/contact')
      expect([input(wrapper, 'name').element.value, wrapper.find('button[type="submit"]').text()]).toEqual(['Μαρία', 'Αποστολή…'])
      await press(wrapper)
      done({})
      await flushPromises()
      await flushPromises()
      expect(wrapper.find('[role="status"]').exists()).toBe(true)
      expect(document.activeElement).not.toBe(wrapper.find('[role="status"]').element)
      expect(sent().map(({ path }) => path)).toEqual(['/quote'])

      await go('/withdrawal')
      expect(input(wrapper, 'name').element.value).toBe('')
    })

    it('keeps what a field was refused for beside what was typed in it', async () => {
      api.routes({ [URL]: failWith(400, { values: { email: ['Όχι αυτό.'] }, code: 'invalid', fields: { values: { email: [{ message: 'Όχι αυτό.', code: 'invalid' }] } } }) })
      const wrapper = await form({}, FOOTER, '/quote')
      await input(wrapper, 'name').setValue('Μαρία')
      await input(wrapper, 'email').setValue('maria@example.com')
      await press(wrapper)
      await go('/contact')
      expect([input(wrapper, 'email').element.value, wrong(wrapper)]).toEqual(['maria@example.com', ['Όχι αυτό.']])
    })
  })

  it('goes again under the same id where the form asks the same in another order by now, and where the same boxes were ticked in another', async () => {
    api.routes({ [URL]: failWith(500) })
    const ticks = field('checkbox_group', 'extras', { items: items('Α', 'Β') })
    const wrapper = await form({ elements: [...FIELDS, ticks] })
    await vi.waitFor(() => expect(wrapper.findAll('[role="checkbox"]')).toHaveLength(3))
    const boxes = () => wrapper.findAll('fieldset [role="checkbox"]')
    await input(wrapper, 'name').setValue('Μαρία')
    await boxes()[0]!.trigger('click')
    await boxes()[1]!.trigger('click')
    await press(wrapper)
    wrapper.shown.value = { source: { ...SOURCE, version: 8 }, part: { ...PART, elements: [ticks, ...FIELDS.toReversed()] } }
    await flushPromises()
    await boxes()[0]!.trigger('click')
    await boxes()[0]!.trigger('click')
    await press(wrapper)
    const [first, again] = sent()
    expect([first.values.extras, again.values.extras]).toEqual([['id-Α', 'id-Β'], ['id-Β', 'id-Α']])
    expect(again.answerId).toBe(first.answerId)
  })

  it.each([['after', true], ['before', false]])('has what a field was refused for at the field, in a form that was closed on its way and opened again %s, until it is answered anew', async (_, late) => {
    const REFUSAL = { values: { email: ['Όχι αυτό.'] }, code: 'invalid', fields: { values: { email: [{ message: 'Όχι αυτό.', code: 'invalid' }] } } }
    let refuse!: () => void
    const given = new Promise<void>(resolve => refuse = resolve)
    api.routes({ [URL]: async (...asked: Parameters<ReturnType<typeof failWith>>) => {
      await given
      return failWith(400, REFUSAL)(...asked)
    } })
    const first = await mountForm()
    await input(first, 'name').setValue('Μαρία')
    await input(first, 'email').setValue('maria@example.com')
    await press(first)
    first.unmount()
    if (late) refuse()
    await flushPromises()
    const second = await mountForm()
    refuse()
    await flushPromises()
    await flushPromises()
    expect(wrong(second)).toEqual(['Όχι αυτό.'])
    await input(second, 'email').setValue('maria@example.gr')
    second.unmount()
    expect(wrong(await form())).toEqual([])
  })

  describe('by a customer', () => {
    const typedBy = async (id: number | null) => {
      shopper.user.value = id === null ? null : { id }
      const wrapper = await form()
      await input(wrapper, 'name').setValue('Μαρία')
      return wrapper
    }

    it('is sent as theirs, and by a guest who signed in since, as the customer they are', async () => {
      await press(await typedBy(7))
      mounted!.unmount()
      const wrapper = await typedBy(null)
      shopper.user.value = { id: 8 }
      await press(wrapper)
      expect(sent().map(({ customer }) => customer)).toEqual([7, 8])
    })

    it('stays theirs in a tab that only learned of the next one, and what is typed after a sign-out is nobody\'s', async () => {
      const wrapper = await typedBy(7)
      // Gone without a word, and the next one after: neither is a swap the auth plugin sees.
      shopper.user.value = null
      await nextTick()
      shopper.user.value = { id: 8 }
      await nextTick()
      shopper.cookie = { id: 8 }
      api.routes({ [URL]: failWith(409, { code: 'form_other_customer' }) })
      await press(wrapper)
      expect(sent().map(({ customer }) => customer)).toEqual([7])
      expect(input(wrapper, 'name').element.value).toBe('')

      // A sign-out empties the forms while the tab still names the one who leaves.
      clearNuxtState(STORE_FORMS_STATE)
      shopper.user.value = null
      await input(wrapper, 'name').setValue('Νίκος')
      await press(wrapper)
      expect(sent().at(-1).customer).toBeNull()
    })

    it('is gone from a tab whose session is another\'s by now, which says so', async () => {
      const wrapper = await typedBy(7)
      shopper.cookie = { id: 8 }
      api.routes({ [URL]: failWith(409, { code: 'form_other_customer' }) })
      await press(wrapper)
      expect(alert(wrapper)).toContain('Ο λογαριασμός άλλαξε')
      expect(alert(wrapper)).toContain('δεν στάλθηκαν και σβήστηκαν')
      expect(input(wrapper, 'name').element.value).toBe('')
      expect(shopper.user.value).toEqual({ id: 8 })
      await input(wrapper, 'name').setValue('Νίκος')
      await press(wrapper)
      expect(sent().at(-1).customer).toBe(8)
    })

    it.each([['before the answer came', true], ['after it', false]])('says so too in a window that was closed on its way and opened again %s', async (_, early) => {
      let refuse!: () => void
      const given = new Promise<void>(resolve => refuse = resolve)
      api.routes({ [URL]: async (...asked: Parameters<ReturnType<typeof failWith>>) => {
        await given
        return failWith(409, { code: 'form_other_customer' })(...asked)
      } })
      const first = await typedBy(7)
      shopper.cookie = { id: 8 }
      await press(first)
      first.unmount()
      const answered = async () => {
        refuse()
        await flushPromises()
        await flushPromises()
      }
      if (!early) await answered()
      const second = await form()
      if (early) await answered()
      expect(alert(second)).toContain('Ο λογαριασμός άλλαξε')
      expect(input(second, 'name').element.value).toBe('')
    })
  })

  it('from a window goes to the page of the section it stands in, whichever section\'s button opened it', async () => {
    const window: ElementItem = { type: 'modal', part: { nodeId: 'w', title: 'Προσφορά', elements: [{ type: 'form', part: PART }] } }
    const section = (id: string, elements: ElementItem[]) => ({ id, componentType: 'free_section', props: { elements }, embeddedVideos: [] })
    const page = await mountSuspended(defineComponent({
      setup() {
        providePageSections(() => [section('a', []), { ...section('b', [window]), formSource: SOURCE }])
        // The section of the button holds no form.
        provideFormSource(() => undefined)
        provideClosedElements()
        return () => h(OpenWindow, { action: { kind: 'openWindow', window: 'w' } }, { default: ({ label, control }: ButtonActionDrawing) => h('button', { id: 'go', onClick: control.onClick }, label) })
      },
    }), { route: '/quote', attachTo: document.body })
    await page.find('#go').trigger('click')
    const name = await vi.waitFor(() => {
      const found = document.querySelector<HTMLInputElement>('[role="dialog"] input[name="name"]')
      expect(found).not.toBeNull()
      return found!
    })
    name.value = 'Μαρία'
    name.dispatchEvent(new Event('input'))
    document.querySelector('[role="dialog"] form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
    await flushPromises()
    await flushPromises()
    page.unmount()
    expect(sent()).toEqual([expect.objectContaining({ ...SOURCE, values: { name: 'Μαρία', news: false } })])
  })

  it('takes nothing more while it is on its way, since that would be in no answer, and is open again when it is refused', async () => {
    let refuse!: () => void
    api.routes({ [URL]: () => new Promise((_, reject) => {
      refuse = () => reject(Object.assign(new Error('Gateway Timeout'), { status: 504, request: URL, options: { method: 'POST' } }))
    }) })
    const wrapper = await form({ elements: [...FIELDS, field('radio_group', 'topic', { items: items('Στέγη') })] })
    await vi.waitFor(() => expect(wrapper.findAll('[role="radio"]')).toHaveLength(1))
    await wrapper.find('[role="radio"]').trigger('click')
    await input(wrapper, 'name').setValue('Μαρία')
    const open = () => wrapper.findAll('input[name="name"], input[name="email"], [role="checkbox"], [role="radio"], button[aria-label^="Καθαρισμός"]').map(control => control.attributes('disabled') === undefined)
    expect(open()).toEqual([true, true, true, true, true])
    await press(wrapper)
    expect(open()).toEqual([false, false, false, false, false])
    refuse()
    await flushPromises()
    await flushPromises()
    expect(open()).toEqual([true, true, true, true, true])
    expect(input(wrapper, 'name').element.value).toBe('Μαρία')
  })

  it('belongs to its page: one made from it, with the same ids, starts empty', async () => {
    const first = await mountForm()
    await input(first, 'name').setValue('Μαρία')
    first.unmount()
    expect(input(await form({}, { ...SOURCE, document: 'page:copy' }), 'name').element.value).toBe('')
  })

  it('goes with the session of who signs out, from a form in sight and from one that closed', async () => {
    const closed = await mountForm({ nodeId: 'form_2' })
    await input(closed, 'name').setValue('Μαρία')
    closed.unmount()
    const wrapper = await form()
    await input(wrapper, 'name').setValue('Μαρία')
    clearNuxtState(STORE_FORMS_STATE)
    await flushPromises()
    expect(input(wrapper, 'name').element.value).toBe('')
    wrapper.unmount()
    expect(input(await form({ nodeId: 'form_2' }), 'name').element.value).toBe('')
  })

  it.each([['taken away', []], ['closed', [{ nodeId: 'id-Β', label: 'Β', disabled: true }]]])('is not a choice the store has %s since: it is not sent, and nobody is stuck with it', async (_, left) => {
    const elements = (options: UiPart[]) => [field('checkbox_group', 'extras', { required: true, max: 1, items: options }), field('select', 'hour', { items: options })]
    const wrapper = await form({ elements: elements(items('Α', 'Β')) })
    await vi.waitFor(() => expect(wrapper.findAll('[role="checkbox"]')).toHaveLength(2))
    await wrapper.findAll('[role="checkbox"]')[1]!.trigger('click')
    wrapper.shown.value = { ...wrapper.shown.value, part: { ...PART, elements: elements([...items('Α'), ...left]) } }
    await flushPromises()
    await press(wrapper)
    expect(wrong(wrapper)).toEqual(['Συμπλήρωσε αυτό το πεδίο.'])
    await wrapper.findAll('[role="checkbox"]')[0]!.trigger('click')
    await press(wrapper)
    expect(sent().map(({ values }) => values)).toEqual([{ extras: ['id-Α'] }])
  })

  it('stops a recording at once where the form opens with a box ticked', async () => {
    const first = await mountForm()
    await first.find('[role="checkbox"]').trigger('click')
    first.unmount()
    holds.length = 0
    await form()
    expect(holds.map(active => active())).toEqual([true])
  })

  it('leaves for no tracker: a recording reads none of it and stops at the first touch, and GA4 hears only that a form was sent', async () => {
    const wrapper = await form()
    expect(wrapper.find('form').element.closest('[data-clarity-mask="true"]')).not.toBeNull()
    expect(holds.map(active => active())).toEqual([false])
    await input(wrapper, 'name').trigger('focusin')
    expect(holds.map(active => active())).toEqual([true])
    await input(wrapper, 'name').setValue('Μαρία')
    await press(wrapper)
    expect(holds.map(active => active())).toEqual([false])
    expect(trackLead.mock.calls).toEqual([[]])
  })

  it('is kept by Django whatever a tag does', async () => {
    trackLead.mockImplementation(() => {
      throw new Error('blocked')
    })
    const wrapper = await form()
    await input(wrapper, 'name').setValue('Μαρία')
    await press(wrapper)
    expect(wrapper.find('[role="status"]').exists()).toBe(true)
  })
})
