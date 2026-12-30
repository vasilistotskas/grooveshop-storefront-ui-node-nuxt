import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import type { Pinia } from 'pinia'
import BuilderPresenceNotice from '~/components/Builder/PresenceNotice.vue'
import { useBuilderPresenceStore } from '~/stores/builderPresence'
import presenceSource from '~/components/Builder/PresenceNotice.vue?raw'
import labels from '~/builder/labels/el.json'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'

/**
 * The soft "Maria is editing" notice: the editor tells Django which documents
 * it has open every few seconds, shows who else has them, and lets go on
 * leaving. It is a hint: a failing heartbeat shows nothing and breaks nothing.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const entry = (id: number, name: string, agent: string | null = null) => ({ id, name, since: '2026-11-03T10:00:00+02:00', agent })

const editorStore = () => useBuilderEditorStore(useNuxtApp().$pinia as Pinia)

beforeEach(() => {
  setActivePinia(createPinia())
  editorStore().staffId = 7
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
})

afterEach(async () => {
  editorStore().staffId = undefined
  vi.useRealTimers()
  if (useNuxtApp().$i18n.locale.value !== 'el') await useNuxtApp().$i18n.setLocale('el')
})

describe('the presence notice', () => {
  it('beats at once with the page being edited, and shows who else is on it', async () => {
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(9, 'Nikos Georgiou')] } } })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()

    expect(api.callsTo('/api/builder/presence')[0]!.options).toMatchObject({ method: 'POST', body: { documents: ['template:home'] } })
    expect(wrapper.find('[role="status"]').text()).toContain('Nikos Georgiou')
  })

  it('names every person when several are on a document', async () => {
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(9, 'Nikos'), entry(11, 'Eleni')] } } })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()

    expect(wrapper.text()).toContain('Nikos, Eleni')
  })

  it('shows nothing while nobody else is on the documents', async () => {
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [] } } })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()

    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('beats again every BUILDER_PRESENCE_HEARTBEAT_MS, and updates who is there', async () => {
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [] } } })
    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()
    expect(api.callsTo('/api/builder/presence')).toHaveLength(1)

    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(9, 'Nikos Georgiou')] } } })
    await vi.advanceTimersByTimeAsync(BUILDER_PRESENCE_HEARTBEAT_MS)
    await flushPromises()

    expect(api.callsTo('/api/builder/presence')).toHaveLength(2)
    expect(wrapper.text()).toContain('Nikos Georgiou')
  })

  it('shows nothing, and does not fail, when Django cannot be asked', async () => {
    api.routes({ '/api/builder/presence': failWith(502) })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()

    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(useBuilderPresenceStore().others).toEqual({})
  })

  // The store has a header, a footer and a theme: the editor opens all three
  // with the page (`documentsWith`), so the heartbeat names them, and the
  // notice names each as the outline and the Publish dialog do.
  describe('with the documents the page is edited with', () => {
    beforeEach(() => {
      editorStore().documents = ['template:home', 'group:header', 'group:footer', BUILDER_THEME_DOCUMENT].map(key => makeBuilderDocumentRow({ key }))
    })

    afterEach(() => {
      editorStore().documents = []
    })

    it('beats with the page, its groups and the theme', async () => {
      api.routes({ '/api/builder/presence': { documents: {} } })

      await mountSuspended(BuilderPresenceNotice, { route: false })
      await flushPromises()

      expect(api.callsTo('/api/builder/presence')[0]!.options).toMatchObject({ body: { documents: ['template:home', 'group:header', 'group:footer', BUILDER_THEME_DOCUMENT] } })
    })

    it('names the theme and a section group by what they are, not by an address', async () => {
      api.routes({ '/api/builder/presence': { documents: { [BUILDER_THEME_DOCUMENT]: [entry(9, 'Nikos')], 'group:footer': [entry(11, 'Eleni')] } } })

      const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
      await flushPromises()

      // Each line is the component's own `line` text naming the document as the editor labels do.
      const texts = componentTexts(presenceSource, 'PresenceNotice.vue')
      const lines = wrapper.findAll('[role="status"] li').map(line => line.text())
      expect(lines).toEqual([
        texts.t('line', { names: 'Eleni', document: labels.groups.footer }, 1),
        texts.t('line', { names: 'Nikos', document: labels.documents.theme }, 1),
      ])
    })
  })

  it('shows another person\'s AI app and whose it is, in Greek and English', async () => {
    vi.useRealTimers()
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(9, 'Nikos', 'Claude')] } } })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()
    const texts = componentTexts(presenceSource, 'PresenceNotice.vue')
    expect(wrapper.find('[role="status"]').text()).toContain(texts.t('otherApp', { app: 'Claude', name: 'Nikos', document: labels.templates.home }))

    await useNuxtApp().$i18n.setLocale('en')
    await flushPromises()
    texts.locale.value = 'en'
    expect(wrapper.find('[role="status"]').text()).toContain(texts.t('otherApp', { app: 'Claude', name: 'Nikos', document: 'Home page' }))
  })

  it('shows the signed-in person\'s own AI app in Greek and English without saying others are editing', async () => {
    vi.useRealTimers()
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(7, 'Maria', 'Claude')] } } })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()
    const texts = componentTexts(presenceSource, 'PresenceNotice.vue')
    const elText = wrapper.find('[role="status"]').text()
    expect(elText).toContain(texts.t('titleOwnApp'))
    expect(elText).toContain(texts.t('ownApp', { app: 'Claude', document: labels.templates.home }))
    expect(elText).not.toContain(texts.t('title'))

    await useNuxtApp().$i18n.setLocale('en')
    await flushPromises()
    texts.locale.value = 'en'
    const enText = wrapper.find('[role="status"]').text()
    expect(enText).toContain(texts.t('titleOwnApp'))
    expect(enText).toContain(texts.t('ownApp', { app: 'Claude', document: 'Home page' }))
  })

  it('shows a person and their own AI app as distinct lines', async () => {
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(7, 'Maria', null), entry(7, 'Maria', 'Claude')] } } })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()
    const texts = componentTexts(presenceSource, 'PresenceNotice.vue')
    const items = wrapper.findAll('[role="status"] li').map(li => li.text())
    expect(items).toEqual([
      texts.t('line', { names: 'Maria', document: labels.templates.home }, 1),
      texts.t('ownApp', { app: 'Claude', document: labels.templates.home }),
    ])
  })

  it('shows two AI apps of one person as distinct lines', async () => {
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(9, 'Nikos', 'Claude'), entry(9, 'Nikos', 'Codex')] } } })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()
    const texts = componentTexts(presenceSource, 'PresenceNotice.vue')
    const items = wrapper.findAll('[role="status"] li').map(li => li.text())
    expect(items).toEqual([
      texts.t('otherApp', { app: 'Claude', name: 'Nikos', document: labels.templates.home }),
      texts.t('otherApp', { app: 'Codex', name: 'Nikos', document: labels.templates.home }),
    ])
  })

  it('changes nothing on the page, so nothing is announced again, while the heartbeats say the same', async () => {
    api.routes({ '/api/builder/presence': () => ({ documents: { 'template:home': [entry(9, 'Nikos'), entry(9, 'Nikos', 'Claude')] } }) })
    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()
    const changes: MutationRecord[] = []
    const observer = new MutationObserver(records => changes.push(...records))
    observer.observe(wrapper.find('[role="status"]').element, { subtree: true, childList: true, characterData: true, attributes: true })

    await vi.advanceTimersByTimeAsync(BUILDER_PRESENCE_HEARTBEAT_MS)
    await flushPromises()

    expect(api.callsTo('/api/builder/presence')).toHaveLength(2)
    expect([...changes, ...observer.takeRecords()]).toEqual([])
    observer.disconnect()
  })

  it('hides an AI app when it lapses on the next heartbeat', async () => {
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(7, 'Maria', 'Claude')] } } })
    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()
    expect(wrapper.find('[role="status"]').exists()).toBe(true)

    api.routes({ '/api/builder/presence': { documents: { 'template:home': [] } } })
    await vi.advanceTimersByTimeAsync(BUILDER_PRESENCE_HEARTBEAT_MS)
    await flushPromises()
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('renders an untrusted app name as text with CSS truncation and full title', async () => {
    const malicious = '<b>Very long AI app name that must stay text</b>'
    api.routes({ '/api/builder/presence': { documents: { 'template:home': [entry(7, 'Maria', malicious)] } } })

    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()
    const span = wrapper.find(`[title="${malicious}"]`)
    expect(span.exists()).toBe(true)
    expect(span.text()).toBe(malicious)
    expect(span.find('b').exists()).toBe(false)
    expect(span.classes()).toContain('truncate')
  })

  it('lets go of the documents when the editor is left', async () => {
    api.routes({ '/api/builder/presence': { documents: {} } })
    const wrapper = await mountSuspended(BuilderPresenceNotice, { route: false })
    await flushPromises()

    wrapper.unmount()
    await flushPromises()

    expect(api.callsTo('/api/builder/presence').at(-1)!.options).toMatchObject({ method: 'DELETE' })
  })
})
