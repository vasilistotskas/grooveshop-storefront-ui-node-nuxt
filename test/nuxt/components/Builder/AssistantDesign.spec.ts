import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderAssistant from '~/components/Builder/Assistant.vue'
import assistantSource from '~/components/Builder/Assistant.vue?raw'
import planSource from '~/components/Builder/PlanReview.vue?raw'
import fieldSource from '~/components/Builder/ReferenceField.vue?raw'
import labels from '~/builder/labels/el.json'
import { BUILDER_ASSISTANT_ERROR_CODES } from '~~/shared/constants/builderAssistant'
import { makeEmptyBrandGuide } from '~~/test/fixtures/brandGuide'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import plan from '~~/test/fixtures/gateway/builderPlan.json'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'

/** The panel's way from a design to a page: given, read, reviewed, built, or refused with what to do next. */
const { measure, draw, api } = await vi.hoisted(async () => ({
  measure: vi.fn(),
  draw: vi.fn(),
  api: (await import('~~/test/helpers/api')).createApiMock(),
}))
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('measureReferenceImage', () => measure)
mockNuxtImport('drawReferenceTiles', () => draw)
vi.mock('~/pages/_builder.vue', () => ({ default: defineComponent({ render: () => null }) }))

const texts = componentTexts(assistantSource, 'Assistant.vue')
const planTexts = componentTexts(planSource, 'PlanReview.vue')
const fieldTexts = componentTexts(fieldSource, 'ReferenceField.vue')
const HOME = 'template:home'
const NAMES = { hero: labels.blocks.hero_banner.label, faq: labels.blocks.faq.label, features: labels.blocks.features_grid.label }
const SETTINGS_URL = 'https://api.test/el/admin/tenant/tenant/1/change/'
const fetchMock = vi.fn<typeof fetch>()

const answers = (...events: [string, unknown][]) => new Response(
  events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(''),
  { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
)
const threeSections = { ...plan, textsAreMine: false, sections: [...plan.sections, { type: 'features_grid', intent: '<img src=x onerror=alert(1)>', textsSeen: ['<b>Δωρεάν</b>'], layoutNotes: '' }] }

async function mountPanel({ settingsUrl = null as string | null, exhausted = false } = {}) {
  const editor = useBuilderEditorStore()
  editor.role = 'admin'
  await editor.open(HOME)
  const assistant = useBuilderAssistantStore()
  assistant.open = true
  assistant.state = { available: true, settingsUrl, budget: { exhausted, resetsAt: '2026-12-31T00:00:00Z' } }
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, { default: () => h(BuilderAssistant) }),
  }), { route: '/_builder', attachTo: document.body })
  await flushPromises()
  return { wrapper, assistant }
}
type Panel = Awaited<ReturnType<typeof mountPanel>>['wrapper']

const button = (wrapper: Panel, name: string) => wrapper.findAll('button').find(item => item.text() === name || item.attributes('aria-label') === name)

async function press(wrapper: Panel, name: string) {
  const target = button(wrapper, name)!
  target.element.focus()
  await target.trigger('click')
  await flushPromises()
}

/** Gives the panel a picture, by paste. */
async function paste(...files: File[]) {
  const event = Object.assign(new Event('paste', { cancelable: true }), { clipboardData: { files } })
  window.dispatchEvent(event)
  await flushPromises()
  return event
}
const PICTURE = new File(['x'], 'σχέδιο.png', { type: 'image/png' })

async function reviewed(data: unknown = threeSections) {
  const panel = await mountPanel()
  fetchMock.mockResolvedValueOnce(answers(['plan', data], ['done', {}]))
  await press(panel.wrapper, texts.t('design.start'))
  await paste(PICTURE)
  await press(panel.wrapper, texts.t('design.send'))
  await vi.waitFor(() => expect(panel.assistant.review).toBeDefined())
  await flushPromises()
  return panel
}
const order = (wrapper: Panel) => wrapper.findAll('[data-section]').map(row => row.get('h4').text())
const focused = () => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim()

beforeEach(() => {
  resetBuilderEditorStores()
  clearNuxtData()
  setTenant()
  vi.stubGlobal('fetch', fetchMock)
  measure.mockResolvedValue({ width: 1000, height: 1000 })
  draw.mockResolvedValue([{ mediaType: 'image/png', data: 'AAAA' }])
  api.routes({
    '/api/builder/documents': [makeBuilderDocumentRow()],
    [`/api/builder/documents/${encodeURIComponent(HOME)}`]: { ...makeBuilderDocumentRow(), draft: { sections: {}, order: [] }, i18n: {}, draftCatalogueHash: 'h' },
    '/api/builder/brand-guide': makeEmptyBrandGuide(),
  })
})

describe('giving a design', () => {
  it('says whose texts they are and where the design goes before the button that sends it, off until there is one', async () => {
    const { wrapper } = await mountPanel()

    await press(wrapper, texts.t('design.start'))

    const send = button(wrapper, texts.t('design.send'))!
    expect(send.attributes('disabled')).toBeDefined()
    const all = wrapper.text()
    for (const line of ['mine', 'mineHelp', 'goesTo']) {
      expect(all.indexOf(fieldTexts.t(line))).toBeGreaterThan(-1)
      expect(all.indexOf(fieldTexts.t(line))).toBeLessThan(all.indexOf(texts.t('design.send')))
    }
    expect(wrapper.get('[role="checkbox"]').attributes('aria-checked')).toBe('false')
    // Nothing else to send with beside it.
    expect(wrapper.find('textarea').exists()).toBe(false)

    expect((await paste(PICTURE)).defaultPrevented).toBe(true)
    expect(wrapper.text()).toContain('σχέδιο.png')
    expect(button(wrapper, texts.t('design.send'))!.attributes('disabled')).toBeUndefined()
  })

  it('says which part of a tall picture is left out before it is sent', async () => {
    measure.mockResolvedValue({ width: 1000, height: 11230 })
    const { wrapper } = await mountPanel()
    await press(wrapper, texts.t('design.start'))

    await paste(PICTURE)

    expect(wrapper.text().replaceAll('\u00A0', ' ')).toContain(fieldTexts.t('leftOut', { sent: '50%', left: '50%' }))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends the design with the person\'s answer on the texts, for the open page', async () => {
    const { wrapper } = await mountPanel()
    fetchMock.mockResolvedValueOnce(answers(['plan', plan], ['done', {}]))
    await press(wrapper, texts.t('design.start'))
    await paste(PICTURE)
    await wrapper.get('[role="checkbox"]').trigger('click')

    await press(wrapper, texts.t('design.send'))

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/builder/assistant/plan'])
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toEqual({
      documentKey: HOME, mode: 'plan', message: labels.designAsks.read, references: { images: [{ mediaType: 'image/png', data: 'AAAA' }], html: '', textsAreMine: true }, locale: 'el',
    })
  })

  it('names what a refused file is and what to do, and leaves pasted text alone', async () => {
    const { wrapper } = await mountPanel()
    await press(wrapper, texts.t('design.start'))

    expect((await paste()).defaultPrevented).toBe(false)
    await paste(new File(['%PDF'], 'σελίδα.pdf', { type: 'application/pdf' }))

    expect(wrapper.get('[data-design] [role="alert"]').text()).toContain(`σελίδα.pdf: ${fieldTexts.t('problems.kind')}`)
  })

  it('keeps the keyboard in the list when a file is taken out: the next file, else where files are added', async () => {
    const { wrapper } = await mountPanel()
    await press(wrapper, texts.t('design.start'))
    await paste(PICTURE, new File(['x'], 'β.png', { type: 'image/png' }))
    const remove = (name: string) => fieldTexts.t('remove', { name })

    await press(wrapper, remove('σχέδιο.png'))
    expect(focused()).toBe(remove('β.png'))
    await press(wrapper, remove('β.png'))

    expect(document.activeElement?.getAttribute('role')).toBe('button')
    expect(document.activeElement?.textContent).toContain(fieldTexts.t('add'))
  })

  it('keeps the files, and sends them, though the panel is closed meanwhile', async () => {
    const { wrapper, assistant } = await mountPanel()
    await press(wrapper, texts.t('design.start'))
    await paste(PICTURE)
    const drawing = Promise.withResolvers<unknown>()
    draw.mockReturnValue(drawing.promise)
    fetchMock.mockResolvedValueOnce(answers(['plan', plan], ['done', {}]))
    await press(wrapper, texts.t('design.send'))

    wrapper.unmount()
    expect(assistant.given.items.value).toHaveLength(1)
    drawing.resolve([{ mediaType: 'image/png', data: 'AAAA' }])

    await vi.waitFor(() => expect(assistant.review).toBeDefined())
    expect(assistant.given.empty.value).toBe(true)
  })

  it('returns to the prompt when asked about a section after the panel closed on a design, keeping its files', async () => {
    const { wrapper, assistant } = await mountPanel()
    await press(wrapper, texts.t('design.start'))
    await paste(PICTURE)
    expect(wrapper.text()).toContain('σχέδιο.png')

    assistant.open = false
    wrapper.unmount()
    assistant.show('section')

    const reopened = await mountSuspended(defineComponent({
      render: () => h(UApp, null, { default: () => h(BuilderAssistant) }),
    }), { route: '/_builder', attachTo: document.body })
    await flushPromises()

    expect(reopened.find('[data-design]').exists()).toBe(false)
    expect(reopened.find('textarea').exists()).toBe(true)
    expect(document.activeElement?.tagName).toBe('TEXTAREA')

    await press(reopened, texts.t('design.start'))
    expect(reopened.text()).toContain('σχέδιο.png')
  })

  it('keeps proposed changes that arrive while the pictures are drawn, and does not send the design', async () => {
    const { wrapper, assistant } = await mountPanel()
    await press(wrapper, texts.t('design.start'))
    await paste(PICTURE)
    const drawing = Promise.withResolvers<unknown>()
    draw.mockReturnValueOnce(drawing.promise)
    await press(wrapper, texts.t('design.send'))

    const proposed = { draft: { sections: { faq: { type: 'faq@1', settings: {} } }, order: ['faq'] }, i18n: {} }
    fetchMock.mockResolvedValueOnce(answers(['proposal', proposed], ['done', {}]))
    await assistant.ask('Πρόσθεσε', { documentKey: HOME, nodeId: null })
    expect(assistant.changes).toHaveLength(1)

    drawing.resolve([{ mediaType: 'image/png', data: 'AAAA' }])
    await flushPromises()

    expect(assistant.changes).toHaveLength(1)
    expect(assistant.given.items.value).toHaveLength(1)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/builder/assistant'])
  })

  it('takes a picture pasted in a text field when the clipboard holds no text', async () => {
    const { wrapper } = await mountPanel()
    await press(wrapper, texts.t('design.start'))
    const field = document.body.appendChild(document.createElement('input'))
    const event = Object.assign(new Event('paste', { cancelable: true, bubbles: true }), {
      clipboardData: { files: [PICTURE], getData: () => '' },
    })

    field.dispatchEvent(event)
    await flushPromises()
    field.remove()

    expect(event.defaultPrevented).toBe(true)
    expect(wrapper.text()).toContain('σχέδιο.png')
  })

  it('leaves a paste to the text field when the clipboard also holds text', async () => {
    const { wrapper } = await mountPanel()
    await press(wrapper, texts.t('design.start'))
    const field = document.body.appendChild(document.createElement('input'))
    const event = Object.assign(new Event('paste', { cancelable: true, bubbles: true }), {
      clipboardData: { files: [PICTURE], getData: (type: string) => type === 'text/plain' ? 'καλοκαίρι' : '' },
    })

    field.dispatchEvent(event)
    await flushPromises()
    field.remove()

    expect(event.defaultPrevented).toBe(false)
    expect(wrapper.text()).not.toContain('σχέδιο.png')
  })

  it('is offered to no store whose month\'s budget is used up', async () => {
    const { wrapper } = await mountPanel({ exhausted: true })

    expect(button(wrapper, texts.t('design.start'))).toBeUndefined()
  })
})

describe('reviewing the plan', () => {
  it('lists each section by its library name with all that will be built from, as text, and what no block can show', async () => {
    const { wrapper } = await reviewed()

    expect(order(wrapper)).toEqual([NAMES.hero, NAMES.faq, NAMES.features])
    expect(wrapper.text()).toContain('The opening banner')
    expect(wrapper.text()).toContain('Full width picture')
    expect(wrapper.text()).toContain(planTexts.t('new'))
    expect(wrapper.text()).toContain('A video: No block plays video')
    expect(wrapper.text()).toContain('<img src=x onerror=alert(1)>')
    expect(wrapper.find('img[src="x"]').exists()).toBe(false)

    await wrapper.findAll('[data-section]').at(-1)!.findAll('button').find(item => item.text() === planTexts.t('texts', 1))!.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-section]').at(-1)!.text()).toContain('<b>Δωρεάν</b>')
    // The person was in the panel: they go on from the plan's title.
    expect(document.activeElement?.tagName).toBe('H3')
  })

  it('takes the keyboard when the panel opens on a plan that came before it', async () => {
    const editor = useBuilderEditorStore()
    editor.role = 'admin'
    useBuilderAssistantStore().state = { available: true, settingsUrl: null, budget: { exhausted: false, resetsAt: '2026-12-31T00:00:00Z' } }
    fetchMock.mockResolvedValueOnce(answers(['plan', plan], ['done', {}]))
    await useBuilderAssistantStore().readDesign(HOME, { images: [], html: '<p>x</p>', textsAreMine: false }, 'x')

    await mountPanel()

    await vi.waitFor(() => expect(focused()).toBe(planTexts.t('title')))
  })

  it('moves a section by its buttons and keeps the keyboard on them', async () => {
    const { wrapper } = await reviewed()
    const up = (name: string) => planTexts.t('up', { name })
    const down = (name: string) => planTexts.t('down', { name })

    await press(wrapper, up(NAMES.features))
    expect(order(wrapper)).toEqual([NAMES.hero, NAMES.features, NAMES.faq])
    expect(focused()).toBe(up(NAMES.features))

    // At the top its "up" is off: the keyboard goes to the button beside it.
    await press(wrapper, up(NAMES.features))
    expect(order(wrapper)).toEqual([NAMES.features, NAMES.hero, NAMES.faq])
    expect(focused()).toBe(down(NAMES.features))
  })

  it('takes sections out, the keyboard going to the next one, and builds nothing of none', async () => {
    const { wrapper } = await reviewed()
    const remove = (name: string) => planTexts.t('remove', { name })

    await press(wrapper, remove(NAMES.faq))
    expect(order(wrapper)).toEqual([NAMES.hero, NAMES.features])
    expect(focused()).toBe(remove(NAMES.features))
    await press(wrapper, remove(NAMES.features))
    expect(focused()).toBe(remove(NAMES.hero))
    await press(wrapper, remove(NAMES.hero))

    expect(focused()).toBe(planTexts.t('title'))
    expect(wrapper.text()).toContain(planTexts.t('none'))
    expect(button(wrapper, texts.t('plan.build'))!.attributes('disabled')).toBeDefined()
  })

  it('builds what the person left, and only once they say so', async () => {
    const { wrapper, assistant } = await reviewed()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await press(wrapper, planTexts.t('remove', { name: NAMES.faq }))
    fetchMock.mockResolvedValueOnce(answers(['proposal', { draft: { sections: { faq: { type: 'faq@1', settings: {} } }, order: ['faq'] }, i18n: {} }], ['done', {}]))

    await press(wrapper, texts.t('plan.build'))

    const body = JSON.parse(String(fetchMock.mock.lastCall![1]!.body))
    expect(body.message).toBe(labels.designAsks.build)
    expect(body.plan.sections.map(({ type }: { type: string }) => type)).toEqual(['hero_banner', 'features_grid'])
    await vi.waitFor(() => expect(wrapper.text()).toContain(texts.t('review.keepAll')))
    expect(assistant.review).toBeUndefined()
  })

  it('lets the plan go with nothing asked, the keyboard back in the prompt', async () => {
    const { wrapper, assistant } = await reviewed()

    await press(wrapper, texts.t('design.cancel'))

    expect(assistant.review).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(document.activeElement?.tagName).toBe('TEXTAREA')
  })

  it('is not built before the editor has its page', async () => {
    const { wrapper } = await reviewed()
    const build = () => button(wrapper, texts.t('plan.build'))!.attributes('disabled')
    expect(build()).toBeUndefined()

    useBuilderEditorStore().status = 'loading'
    await flushPromises()

    expect(build()).toBeDefined()
  })

  it('is not built again while the month\'s budget is used up, and waits until the store has some', async () => {
    const { wrapper, assistant } = await reviewed()
    fetchMock.mockResolvedValueOnce(answers(['error', { message: 'x', code: 'budget_exhausted', resetsAt: '2027-01-01T00:00:00+02:00' }]))
    const build = () => button(wrapper, texts.t('plan.build'))!.attributes('disabled')
    await press(wrapper, texts.t('plan.build'))
    await vi.waitFor(() => expect(wrapper.text()).toContain(texts.t('budget.title')))

    expect(build()).toBeDefined()
    expect(order(wrapper)).toEqual([NAMES.hero, NAMES.faq, NAMES.features])

    api.routes({ '/api/builder/assistant': { ...assistant.state, budget: { exhausted: false, resetsAt: '2027-02-01T00:00:00+02:00' } } })
    await press(wrapper, texts.t('unreachable.retry'))
    expect(build()).toBeUndefined()
  })

  it('leaves nothing to try again once it is cancelled after a failed build', async () => {
    const { wrapper } = await reviewed()
    fetchMock.mockResolvedValueOnce(answers(['error', { message: 'x', code: 'provider_error' }]))
    await press(wrapper, texts.t('plan.build'))
    await vi.waitFor(() => expect(wrapper.text()).toContain(texts.t('error.codes.provider_error')))

    await press(wrapper, texts.t('design.cancel'))

    expect(button(wrapper, texts.t('error.retry'))).toBeUndefined()
    expect(wrapper.text()).not.toContain(texts.t('error.codes.provider_error'))
  })

  it('is built only on its own page, which it names', async () => {
    const { wrapper } = await reviewed()

    await useRouter().push({ query: { doc: 'page:summer-sale' } })
    await vi.waitFor(() => expect(wrapper.text()).toContain(texts.t('plan.elsewhere', { page: labels.templates.home })))

    expect(button(wrapper, texts.t('plan.build'))!.attributes('disabled')).toBeDefined()
  })
})

describe('a refusal', () => {
  async function failed(code: string, settingsUrl: string | null = null, message = 'από την πύλη') {
    const panel = await mountPanel({ settingsUrl })
    fetchMock.mockResolvedValueOnce(answers(['error', { message, code }]))
    await press(panel.wrapper, texts.t('design.start'))
    await paste(PICTURE)
    await press(panel.wrapper, texts.t('design.send'))
    await vi.waitFor(() => expect(panel.assistant.failure).toBeDefined())
    await flushPromises()
    return panel
  }

  const UNREADABLE = 'reference_unreadable'
  const LIMITED = 'rate_limited'

  it.each(BUILDER_ASSISTANT_ERROR_CODES.filter(code => ![UNREADABLE, LIMITED].includes(code)))('has its own sentence in Greek and in English: %s', (code) => {
    const [el, en] = (['el', 'en'] as const).map(locale => texts.t(`error.codes.${code}`, {}, { locale }))
    expect(el).toMatch(/[α-ω]/)
    expect(en).toMatch(/^[A-Z][^α-ωΑ-Ω]+\.$/)
  })

  it('of a file by the gateway says its reason and what to do next, and offers another design, not the same again', async () => {
    const { wrapper } = await failed('reference_rejected', null, 'Το αρχείο HTML της αναφοράς δεν διαβάζεται.')

    expect(wrapper.text()).toContain(texts.t('design.failed'))
    expect(wrapper.text()).toContain(`Το αρχείο HTML της αναφοράς δεν διαβάζεται. ${texts.t('error.codes.reference_rejected')}`)
    expect(button(wrapper, texts.t('error.retry'))).toBeUndefined()
    await press(wrapper, texts.t('design.another'))
    expect(wrapper.find('[data-design]').exists()).toBe(true)
  })

  it.each([
    ['who may change it, with the way there', SETTINGS_URL, 'manage', true],
    ['anyone else, with whom to ask', null, 'ask', false],
  ])('for a model that reads no pictures tells %s', async (_who, settingsUrl, words, linked) => {
    const { wrapper } = await failed(UNREADABLE, settingsUrl)

    expect(wrapper.text()).toContain(texts.t(`error.unreadable.${words}`))
    expect(wrapper.find(`a[href="${SETTINGS_URL}"]`).exists()).toBe(linked)
  })

  it('of a turn too large offers a new conversation, not the same again', async () => {
    const { wrapper, assistant } = await mountPanel()
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 413 }))
    await assistant.ask('Πιο σύντομο', { documentKey: HOME, nodeId: null })
    await flushPromises()
    expect(wrapper.text()).toContain(texts.t('error.codes.turn_too_large'))
    expect(button(wrapper, texts.t('error.retry'))).toBeUndefined()

    await wrapper.findAll('button').find(item => item.text() === texts.t('new'))!.trigger('click')

    expect(assistant.messages).toEqual([])
    expect(assistant.failure).toBeUndefined()
  })

  it('that may pass reads the same design again', async () => {
    const { wrapper, assistant } = await failed('plan_invalid')
    expect(wrapper.text()).toContain(texts.t('error.codes.plan_invalid'))
    fetchMock.mockResolvedValueOnce(answers(['plan', plan], ['done', {}]))

    await press(wrapper, texts.t('error.retry'))

    await vi.waitFor(() => expect(assistant.review).toBeDefined())
    expect(fetchMock.mock.calls[1]![1]!.body).toBe(fetchMock.mock.calls[0]![1]!.body)
  })
})
