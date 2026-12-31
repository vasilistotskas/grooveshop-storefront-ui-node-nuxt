import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
import { UApp } from '#components'
import BuilderEditor from '~/components/Builder/Editor.vue'
import BuilderLayout from '~/layouts/builder.vue'
import { failWith } from '~~/test/helpers/api'
import { useBuilderAutosaveStore } from '~/stores/builderAutosave'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { useBuilderLibraryStore } from '~/stores/builderLibrary'
import { builderPageDesigns } from '~/utils/builderPageDesigns'
import { moveNode, removeNode, setNodeSetting } from '~/utils/builderWorkingCopy'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import Sortable from 'sortablejs'
import type { SortableEvent } from 'sortablejs'
import type { BuilderSessionInfo } from '~~/shared/schemas/builderSession'
import publishSource from '~/components/Builder/Publish.vue?raw'
import librarySource from '~/components/Builder/Library.vue?raw'
import conflictSource from '~/components/Builder/ConflictDialog.vue?raw'
import canvasSource from '~/components/Builder/Canvas.vue?raw'
import shareSource from '~/components/Builder/ShareDialog.vue?raw'
import historySource from '~/components/Builder/VersionHistory.vue?raw'
import previewSource from '~/components/Builder/VersionPreview.vue?raw'
import labels from '~/builder/labels/el.json'
import { componentTexts } from '~~/test/helpers/componentTexts'
import editorSource from '~/components/Builder/Editor.vue?raw'
import assistantSource from '~/components/Builder/Assistant.vue?raw'
import newPageSource from '~/components/Builder/NewPage.vue?raw'
import fieldSource from '~/components/Builder/ReferenceField.vue?raw'
import pageSettingsSource from '~/components/Builder/PageSettings.vue?raw'
import themePanelSource from '~/components/Builder/ThemePanel.vue?raw'
import { useBuilderAssistantStore } from '~/stores/builderAssistant'
import type { PublishProblem } from '~~/shared/openapi/types.gen'
import { makeBuilderDocumentInvalidError, makeBuilderDocumentRow, makeBuilderProblem } from '~~/test/fixtures/builderDocument'
import { makeEmptyBrandGuide } from '~~/test/fixtures/brandGuide'
import plan from '~~/test/fixtures/gateway/builderPlan.json'

/**
 * The page editor around a signed-in staff member: it opens the page the
 * address names (the home page by default) with the store's section groups,
 * lists them in the outline in the order the storefront draws them, keeps
 * the selection in the address, and switches pages from the top bar.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
/** The browser's own work on a picture a person gives. */
const { measure, draw } = vi.hoisted(() => ({ measure: vi.fn(), draw: vi.fn() }))
mockNuxtImport('measureReferenceImage', () => measure)
mockNuxtImport('drawReferenceTiles', () => draw)
/** The size of the preview's pane, for a test that measures in it: happy-dom lays nothing out. */
const pane = vi.hoisted(() => ({ size: undefined as { width: number, height: number } | undefined }))
mockNuxtImport('useElementSize', original => (...given: Parameters<typeof original>) => {
  const measured = original(...given)
  return pane.size ? { ...measured, width: ref(pane.size.width), height: ref(pane.size.height) } : measured
})
mockNuxtImport('$api', () => api)
// The record pickers read through `useLazyApi`, which fetches with Nuxt's `$fetch`.
mockNuxtImport('$fetch', () => api)

/** A session with hours left: the editor warns of one that is about to end. */
const session: BuilderSessionInfo = { staff: { id: 7, name: 'Maria Papadopoulou', role: 'admin' }, expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString() }

const row = (key: string, kind: string) => ({
  key,
  kind,
  draftRevision: 2,
  updatedAt: '2026-11-02T10:00:00+02:00',
  updatedBy: null,
  agent: null,
  publishedVersion: 1,
  hasUnpublishedChanges: false,
})

const detail = <Draft>(key: string, kind: string, draft: Draft) => ({ ...row(key, kind), draft, i18n: {}, draftCatalogueHash: 'h' })

const HOME = detail('template:home', 'template', {
  sections: {
    hero: {
      type: 'hero_banner@5',
      settings: { heading: 'Ενέργεια για όλη τη μέρα' },
      blocks: {
        's1': { type: 'stat@1', settings: { label: 'παραγγελίες', value: '2.500+' } },
        'hero-primaryButton': { type: 'button@1', settings: {} },
        'hero-secondaryButton': { type: 'button@1', settings: {} },
        'hero-image': { type: 'image@1', settings: {} },
      },
      blockOrder: ['s1', 'hero-primaryButton', 'hero-secondaryButton', 'hero-image'],
    },
    grid: {
      type: 'products_grid@5',
      settings: { products: { mode: 'filter', ordering: 'newest', limit: 8 } },
      blocks: { 'grid-seeAllButton': { type: 'button@1', settings: {} } },
      blockOrder: ['grid-seeAllButton'],
    },
    news: { type: 'newsletter_signup@1', disabled: true, settings: {} },
  },
  order: ['hero', 'grid', 'news'],
})
/** The page's tree in the outline, under the header's and the phone menu's. */
const PAGE_TREE = 2
const HEADER = detail('group:header', 'group', { sections: { menu: { type: 'header_menu@1', settings: {} } }, order: ['menu'] })
const FOOTER = detail('group:footer', 'group', { sections: { menu: { type: 'footer_menu@1', settings: {} } }, order: ['menu'] })
const ABOUT = detail('page:summer-sale', 'page', { sections: {}, order: [] })

/** The heartbeat's answer while nobody else has the page open. */
const NOBODY_ELSE = { documents: {} }

const LIST = [row('group:footer', 'group'), row('group:header', 'group'), row('page:summer-sale', 'page'), row('template:home', 'template')]

/** The assistant tab reads the store's brand guide; this store has saved none. */
const BRAND_GUIDE_ROUTE = { '/api/builder/brand-guide': makeEmptyBrandGuide() }

const documentUrl = (key: string) => `/api/builder/documents/${encodeURIComponent(key)}`

beforeEach(() => {
  resetBuilderEditorStores()
  // The list of notices lives as long as the app too, and each editor's toaster would start a timer of its own on every
  // one left in it, which holds that editor for as long.
  useToast().clear()
  setTenant()
  api.routes({
    ...BRAND_GUIDE_ROUTE,
    '/api/builder/documents': LIST,
    '/api/builder/presence': NOBODY_ELSE,
    '/api/builder/whats-new': { unread: 2, url: 'https://api.webside.gr/el/admin/releases/whats-new/' },
    [documentUrl('template:home')]: HOME,
    [documentUrl('group:header')]: HEADER,
    [documentUrl('group:footer')]: FOOTER,
    [documentUrl('page:summer-sale')]: ABOUT,
  })
})

const framed = (as: typeof session) => defineComponent({
  // UApp, as `app.vue` mounts it: the tooltips and menus need its providers.
  render: () => h(UApp, null, { default: () => h(BuilderLayout, null, { default: () => h(BuilderEditor, { session: as }) }) }),
})

async function open(route = '/_builder', as = session) {
  const wrapper = await mountSuspended(framed(as), { route })
  await vi.waitFor(() => expect(useBuilderEditorStore().status).not.toBe('loading'))
  await flushPromises()
  return wrapper
}

/**
 * Waits for the navigation after which `check` holds. The router says when,
 * not the clock: this file mounts the whole editor for every test in one worker,
 * and a full garbage collection of that heap can stop the page for longer
 * than the second `vi.waitFor` gives, which then fails without looking again.
 */
async function navigated(check: () => void): Promise<void> {
  for (;;) {
    try {
      return check()
    }
    catch {
      await new Promise<void>((resolve) => {
        const off = useRouter().afterEach(() => {
          off()
          resolve()
        })
      })
    }
  }
}

/** The outline's sections, each heading with the rows of its tree, as a screen reader meets them. */
function outline(wrapper: Awaited<ReturnType<typeof open>>) {
  return wrapper.findAll('nav[aria-label="Δομή σελίδας"] section').map(section => ({
    heading: section.get('h2').text(),
    rows: section.findAll('[role="treeitem"]').map(item => item.text().replace(/\s+/g, ' ').trim()),
  }))
}

describe('the page editor', () => {
  it('links to the admin\'s What\'s new page with the unread count', async () => {
    const wrapper = await open()

    const link = wrapper.get('a[href="https://api.webside.gr/el/admin/releases/whats-new/"]')
    expect(link.text()).toBe('Τι νέο υπάρχει')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.element.parentElement?.textContent).toMatch(/2$/)
  })

  it('opens the home page with the store\'s groups, in the order the storefront draws them', async () => {
    const wrapper = await open()

    expect(outline(wrapper)).toEqual([
      { heading: 'Κεφαλίδα, σε κάθε σελίδα', rows: ['Κεφαλίδα του καταστήματος, κλειδωμένη: τη χρειάζεται κάθε σελίδα, γι\' αυτό μόνο μετακινείται'] },
      { heading: 'Μενού κινητού, σε κάθε σελίδα', rows: [] },
      { heading: 'Αυτή η σελίδα', rows: ['Ενέργεια για όλη τη μέρα, Κεντρικό banner', 'Πλέγμα προϊόντων', 'Εγγραφή στο newsletter, Κρυφό'] },
      { heading: 'Υποσέλιδο, σε κάθε σελίδα', rows: ['Υποσέλιδο του καταστήματος, κλειδωμένη: τη χρειάζεται κάθε σελίδα, γι\' αυτό μόνο μετακινείται'] },
    ])
    expect(api.callsTo('/api/builder/documents/*').map(call => call.url).sort())
      .toEqual([documentUrl('group:footer'), documentUrl('group:header'), documentUrl('template:home')])
  })

  it('opens the page the address names, and its sections\' blocks around the selected one', async () => {
    const wrapper = await open('/_builder?doc=template:home&node=template:home/s1')

    const selected = wrapper.findAll('[role="treeitem"][aria-selected="true"]')
    expect(selected.map(item => item.text().replace(/\s+/g, ' ').trim())).toEqual(['παραγγελίες, Αριθμός'])
  })

  it('keeps a selection in the address, replacing the entry', async () => {
    const wrapper = await open()
    const replace = vi.spyOn(useRouter(), 'replace')

    await wrapper.findAll('[role="treeitem"]').find(item => item.text().includes('Πλέγμα προϊόντων'))!.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    await navigated(() => expect(useRoute().query.node).toBe('template:home/grid'))
    expect(replace).toHaveBeenCalled()
  })

  it('says a page has no sections yet', async () => {
    const wrapper = await open('/_builder?doc=page:summer-sale')

    expect(outline(wrapper)[PAGE_TREE]).toEqual({ heading: 'Αυτή η σελίδα', rows: [] })
    expect(wrapper.text()).toContain('Δεν έχει ενότητες ακόμη.')
  })

  it('says the store has no such page, and offers the home page', async () => {
    const wrapper = await open('/_builder?doc=page:gone')

    expect(wrapper.text()).toContain('Η σελίδα δεν βρέθηκε')
    await wrapper.findAll('button').find(button => button.text() === 'Άνοιγμα της αρχικής σελίδας')!.trigger('click')
    await navigated(() => expect(useRoute().query.doc).toBe('template:home'))
  })

  it('does not open a working copy this build cannot read, and says so', async () => {
    api.routes({
      ...BRAND_GUIDE_ROUTE,
      '/api/builder/documents': LIST,
      '/api/builder/presence': NOBODY_ELSE,
      [documentUrl('template:home')]: detail('template:home', 'template', { sections: { a: { type: 'x@1', settings: {} } }, order: [] }),
      [documentUrl('group:header')]: HEADER,
      [documentUrl('group:footer')]: FOOTER,
    })

    const wrapper = await open()

    expect(wrapper.text()).toContain('Η σελίδα δεν ανοίγει')
    expect(wrapper.find('nav[aria-label="Δομή σελίδας"]').exists()).toBe(false)
  })

  it('says the store could not be reached, and tries again on request', async () => {
    api.routes({ ...BRAND_GUIDE_ROUTE, '/api/builder/documents': failWith(502), '/api/builder/presence': NOBODY_ELSE })
    const wrapper = await open()
    expect(wrapper.text()).toContain('Η σελίδα δεν φορτώθηκε')

    api.routes({
      ...BRAND_GUIDE_ROUTE,
      '/api/builder/documents': LIST,
      '/api/builder/presence': NOBODY_ELSE,
      [documentUrl('template:home')]: HOME,
      [documentUrl('group:header')]: HEADER,
      [documentUrl('group:footer')]: FOOTER,
    })
    await wrapper.findAll('button').find(button => button.text() === 'Δοκιμάστε ξανά')!.trigger('click')
    await vi.waitFor(() => expect(useBuilderEditorStore().status).toBe('ready'))
  })

  it('names the store pages and the store\'s own pages in the page switcher', async () => {
    const wrapper = await open()

    await wrapper.get('button[aria-label="Σελίδα για επεξεργασία"]').trigger('click')
    await flushPromises()
    const options = [...document.querySelectorAll('[role="option"]')].map(option => option.textContent?.trim())

    // Every template of the design is there though the store has saved none of them.
    expect(options).toEqual(['Σχετικά με εμάς', 'Επισκόπηση λογαριασμού', 'Σελίδες λογαριασμού', 'Καλάθι', 'Ολοκλήρωση αγοράς', 'Επιβεβαίωση παραγγελίας', 'Επικοινωνία', 'Σελίδα κειμένου', 'Feedback', 'Αρχική σελίδα', 'Σελίδα μηνύματος', 'Η σελίδα δεν βρέθηκε', 'Σελίδα προϊόντος', 'Προϊόντα', 'Σελίδα κατηγορίας', 'Αναζήτηση', 'Σελίδες σύνδεσης', 'Σελίδες εγγραφής', 'Όραμα', 'Υπαναχώρηση', '/summer-sale'])
  })

  it('offers a link to send of a page, and of none that is somebody\'s own', async () => {
    const offered = async (route: string) => (await open(route)).find('button[aria-label="Κοινή προεπισκόπηση"]').exists()

    expect(await offered('/_builder?doc=template:home')).toBe(true)
    // Nobody has saved the cart: the editor opens it as the store draws it.
    expect(await offered('/_builder?doc=template:cart')).toBe(false)
    expect(useBuilderEditorStore().status).toBe('ready')
  })

  describe('for STAFF, who may look but not change', () => {
    const staffSession = { ...session, staff: { ...session.staff, role: 'staff' as const } }

    it('says the editor is view only, and why', async () => {
      const wrapper = await open('/_builder', staffSession)

      expect(useBuilderEditorStore().canEdit).toBe(false)
      await wrapper.findAll('button').find(button => button.text() === 'Μόνο προβολή')!.trigger('click')
      await flushPromises()

      expect(document.body.textContent).toContain('Ο ρόλος σας (Προσωπικό) επιτρέπει να βλέπετε τις σελίδες του καταστήματος, όχι να τις αλλάζετε.')
    })

    it('still lets them browse the outline', async () => {
      const wrapper = await open('/_builder', staffSession)

      expect(outline(wrapper).map(tree => tree.heading)).toEqual(['Κεφαλίδα, σε κάθε σελίδα', 'Μενού κινητού, σε κάθε σελίδα', 'Αυτή η σελίδα', 'Υποσέλιδο, σε κάθε σελίδα'])
    })
  })

  it.each(['admin', 'owner', 'superuser'] as const)('lets %s edit, without a view-only notice', async (role) => {
    const wrapper = await open('/_builder', { ...session, staff: { ...session.staff, role } })

    expect(useBuilderEditorStore().canEdit).toBe(true)
    expect(wrapper.text()).not.toContain('Μόνο προβολή')
  })

  it('signs out from the account menu', async () => {
    const wrapper = await open()

    await wrapper.get('button[aria-label="Λογαριασμός: Maria Papadopoulou"]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    ;([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(item => item.textContent?.includes('Αποσύνδεση')))!.click()
    await flushPromises()

    expect(wrapper.findComponent(BuilderEditor).emitted('signOut')).toHaveLength(1)
  })
})

describe('the preview', () => {
  /** The canvas's window, as a message port: a real source a message can name. */
  let canvas: MessagePort
  let sent: ReturnType<typeof vi.fn<MessagePort['postMessage']>>

  async function openWithCanvas(route = '/_builder', as = session) {
    const wrapper = await open(route, as)
    canvas = new MessageChannel().port1
    sent = vi.fn<MessagePort['postMessage']>()
    vi.spyOn(canvas, 'postMessage').mockImplementation(sent)
    Object.defineProperty(wrapper.get('iframe').element, 'contentWindow', { value: canvas, configurable: true })
    return wrapper
  }

  function tell(data: Record<string, unknown>, source: MessageEventSource = canvas) {
    window.dispatchEvent(new MessageEvent('message', { data: { channel: BUILDER_CANVAS_CHANNEL, ...data }, source, origin: window.location.origin }))
  }

  const sentKeys = () => sent.mock.calls.map(([command]) => command).filter(command => command.type === 'documents').map(command => Object.keys(command.documents))
  const selected = () => sent.mock.calls.map(([command]) => command).filter(command => command.type === 'select')
  const selections = () => selected().map(command => command.node)
  const box = (node: string) => ({ node, x: 0, y: 120, width: 800, height: 300 })

  it('draws the page at its own address, asked for as the preview', async () => {
    const wrapper = await openWithCanvas()
    const frame = wrapper.get('iframe')

    expect(frame.attributes('src')).toBe('/?builder-canvas')
    expect(frame.attributes('title')).toBe('Προεπισκόπηση: Αρχική σελίδα')
    expect(frame.attributes('sandbox')).toBe('allow-same-origin allow-scripts')
    expect(wrapper.text()).toContain('Η προεπισκόπηση σχεδιάζεται')
  })

  it('sends the page and its groups once the canvas listens, and again on every change', async () => {
    const wrapper = await openWithCanvas('/_builder?node=template:home/hero')

    tell({ type: 'ready' })
    expect(sentKeys()).toEqual([['template:home', 'group:header', 'group:mobile', 'group:footer']])
    expect(sent.mock.calls[0]![1]).toBe(window.location.origin)

    await wrapper.get('button[aria-label="Μετακίνηση κάτω"]').trigger('click')
    await flushPromises()

    const documentsSent = sent.mock.calls.map(([command]) => command).filter(command => command.type === 'documents')
    expect(documentsSent).toHaveLength(2)
    expect(documentsSent[1].documents['template:home'].draft.order).toEqual(['grid', 'hero', 'news'])
  })

  it('shows the preview once drawn, and says when it could not be updated, offering to try again', async () => {
    const wrapper = await openWithCanvas()

    tell({ type: 'drawn', readFailed: false })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Η προεπισκόπηση σχεδιάζεται')

    tell({ type: 'failed' })
    await flushPromises()
    expect(wrapper.text()).toContain('Η προεπισκόπηση δεν ενημερώθηκε')
    await wrapper.findAll('button').find(button => button.text() === 'Δοκιμή ξανά')!.trigger('click')
    expect(sent).toHaveBeenCalledTimes(1)
  })

  it('says that a section could not be read, on the page or around it, until a draw reads it', async () => {
    const wrapper = await openWithCanvas()
    const texts = componentTexts(canvasSource, 'Canvas.vue')
    const said = () => wrapper.text().includes(texts.t('readFailed.title'))

    tell({ type: 'drawn', readFailed: true })
    await flushPromises()
    expect(said()).toBe(true)

    await wrapper.findAll('button').find(button => button.text() === texts.t('failed.retry'))!.trigger('click')
    expect(sentKeys()).toHaveLength(1)
    // A draw that fails altogether has a message of its own.
    tell({ type: 'failed' })
    await flushPromises()
    expect([said(), wrapper.text().includes(texts.t('failed.title'))]).toEqual([false, true])

    tell({ type: 'drawn', readFailed: false })
    await flushPromises()
    expect(said()).toBe(false)
  })

  describe('when the store refuses a save for the page as a whole', () => {
    const DRAFT = `${documentUrl('template:home')}/draft`
    const TOO_MANY_LISTS = makeBuilderProblem({ path: '', code: 'too_many_queries', message: 'The document asks for too many lists.', document: null, params: null })

    /** Moves the hero, so the page is saved and the store refuses it with `errors`. */
    async function refuse(wrapper: Awaited<ReturnType<typeof openWithCanvas>>, errors: PublishProblem[]) {
      api.routes({ ...BRAND_GUIDE_ROUTE, [DRAFT]: failWith(400, makeBuilderDocumentInvalidError(errors)) })
      await wrapper.get('button[aria-label="Μετακίνηση κάτω"]').trigger('click')
      useBuilderAutosaveStore().flush()
      await flushPromises()
      await vi.waitFor(() => expect(useBuilderAutosaveStore().stateOf('template:home')).toBe('invalid'))
      await flushPromises()
    }

    it('says why in the editor words for a known code, naming the limit and the count of the page', async () => {
      const wrapper = await openWithCanvas('/_builder?node=template:home/hero')

      await refuse(wrapper, [TOO_MANY_LISTS])

      const texts = componentTexts(canvasSource, 'Canvas.vue')
      expect(wrapper.text()).toContain(texts.t('refused.title'))
      expect(wrapper.text()).toContain(texts.t('refused.codes.too_many_queries', { count: 1, max: DATA_LIMITS.maxQueriesPerDocument }))
    })

    it('says the reason the store gives for a code the editor has no words for, and nothing for a problem a section shows', async () => {
      const wrapper = await openWithCanvas('/_builder?node=template:home/hero')

      await refuse(wrapper, [
        makeBuilderProblem({ path: '', code: 'document_too_large', message: 'Το έγγραφο είναι πολύ μεγάλο.', document: null, params: null }),
        makeBuilderProblem({ path: '/sections/hero/settings/heading', code: 'invalid_settings', message: 'Πολύ μεγάλο.', document: null, params: null }),
      ])

      const texts = componentTexts(canvasSource, 'Canvas.vue')
      // The innermost Nuxt UI root that holds the title: the alert itself.
      const alert = wrapper.findAll('[data-slot="root"]').filter(item => item.text().includes(texts.t('refused.title'))).at(-1)!
      expect(alert.findAll('li').map(item => item.text())).toEqual(['Το έγγραφο είναι πολύ μεγάλο.'])
    })

    it('does not say the changes are being saved when the preview fails while a save is refused', async () => {
      const wrapper = await openWithCanvas('/_builder?node=template:home/hero')
      const texts = componentTexts(canvasSource, 'Canvas.vue')
      tell({ type: 'failed' })
      await flushPromises()
      expect(wrapper.text()).toContain(texts.t('failed.description'))

      await refuse(wrapper, [TOO_MANY_LISTS])

      expect(wrapper.text()).not.toContain(texts.t('failed.description'))
      expect(wrapper.text()).toContain(texts.t('failed.notSaved'))
    })
  })

  it('takes no message from another window', async () => {
    const wrapper = await openWithCanvas()

    tell({ type: 'drawn', readFailed: false }, new MessageChannel().port1)
    await flushPromises()

    expect(wrapper.text()).toContain('Η προεπισκόπηση σχεδιάζεται')
  })

  it('opens the page a link in the preview leads to', async () => {
    await openWithCanvas()

    tell({ type: 'navigate', path: '/summer-sale' })
    await flushPromises()

    await navigated(() => expect(useRoute().query.doc).toBe('page:summer-sale'))
  })

  it('says a link leads to a page the editor does not build', async () => {
    await openWithCanvas()

    tell({ type: 'navigate', path: '/cart' })
    await flushPromises()

    await vi.waitFor(() => expect(document.body.textContent).toContain('Αυτή η σελίδα δεν φτιάχνεται εδώ'))
    expect(useRoute().query.doc).toBeUndefined()
  })

  it('selects a section clicked in the preview', async () => {
    await openWithCanvas()

    tell({ type: 'pick', node: 'grid' })
    await flushPromises()

    await navigated(() => expect(useRoute().query.node).toBe('template:home/grid'))
  })

  it('selects a node of a section group the preview draws around the page, in the group', async () => {
    await openWithCanvas()

    tell({ type: 'pick', node: 'menu' })
    await flushPromises()

    await navigated(() => expect(useRoute().query.node).toBe('group:header/menu'))
  })

  it('selects nothing for a node that no document of the preview holds', async () => {
    await openWithCanvas()

    tell({ type: 'pick', node: 'nowhere' })
    await flushPromises()

    expect(useRoute().query.node).toBeUndefined()
  })

  it('tells the preview what is selected once it listens, and every time it changes', async () => {
    const wrapper = await openWithCanvas('/_builder?node=template:home/hero')

    tell({ type: 'ready' })
    await wrapper.findAll('[role="treeitem"]').find(item => item.text().startsWith('Πλέγμα προϊόντων'))!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => expect(selections()).toEqual(['hero', 'grid']))
    // Picked once more, since the preview may have closed what holds it.
    await wrapper.findAll('[role="treeitem"]').find(item => item.text().startsWith('Πλέγμα προϊόντων'))!.trigger('click')
    await vi.waitFor(() => expect(selections()).toEqual(['hero', 'grid', 'grid']))
  })

  // The preview stays where it was pressed as the press is answered, and shows whatever else is selected.
  it('says of a selection whether it answers a press on the preview, the same node picked in the outline after it', async () => {
    const wrapper = await openWithCanvas('/_builder?node=template:home/hero')
    const row = () => wrapper.findAll('[role="treeitem"]').find(item => item.text().startsWith('Πλέγμα προϊόντων'))!
    const told = async (...answers: [string, boolean][]) => {
      await flushPromises()
      expect(selected().map(({ node, answersPress }) => [node, answersPress])).toEqual(answers)
    }

    tell({ type: 'ready' })
    tell({ type: 'pick', node: 'grid' })
    await navigated(() => expect(useRoute().query.node).toBe('template:home/grid'))
    await told(['hero', false], ['grid', true])
    await row().trigger('click')
    await told(['hero', false], ['grid', true], ['grid', false])
    tell({ type: 'pick', node: 'grid' })
    await told(['hero', false], ['grid', true], ['grid', false], ['grid', true])
  })

  describe('a text typed over in the preview', () => {
    const HEADING = { node: 'hero', pointer: '/heading' }
    const texts = componentTexts(canvasSource, 'Canvas.vue')
    const commands = () => sent.mock.calls.map(([command]) => command)
    /** The texts the preview was given to be typed over, `null` for an end. */
    const givenTexts = () => commands().filter(({ type }) => type === 'text').map(({ text }) => text)
    const heading = () => findBuilderNode(useBuilderEditorStore().opened['template:home']!.copy.draft, 'hero')!.settings.heading
    const begin = (text: { node: string, pointer: string } = HEADING) => tell({ type: 'editing', ...text, state: 'begin' })
    const typed = (value: string, text: { node: string, pointer: string } = HEADING) => tell({ type: 'edit', ...text, value })

    it('is given as it is stored, with its limit, its lines and its name', async () => {
      await openWithCanvas()

      begin()
      begin({ node: 'hero-primaryButton', pointer: '/label' })

      expect(givenTexts()).toEqual([
        { ...HEADING, value: 'Ενέργεια για όλη τη μέρα', maxLength: expect.any(Number), multiline: false, name: texts.t('editing.name', { name: 'Επικεφαλίδα' }) },
        // The page draws nothing for an empty button, or the section's own words: what is stored is nothing.
        { node: 'hero-primaryButton', pointer: '/label', value: '', maxLength: expect.any(Number), multiline: false, name: texts.t('editing.name', { name: 'Ετικέτα' }) },
      ])
    })

    it.each([
      ['a setting that is no text', { node: 'hero', pointer: '/layout' }],
      ['a setting the block does not have', { node: 'hero', pointer: '/title' }],
      ['a node of no document it draws', { node: 'nowhere', pointer: '/heading' }],
    ])('is not given for %s', async (_case, text) => {
      await openWithCanvas()

      begin(text)
      typed('Νέα', text)
      await flushPromises()

      expect(givenTexts()).toEqual([])
      expect(useBuilderEditorStore().canUndo).toBe(false)
    })

    it('is not given to staff who may only look', async () => {
      await openWithCanvas('/_builder', { ...session, staff: { ...session.staff, role: 'staff' } })

      begin()
      typed('Νέα')

      expect(givenTexts()).toEqual([])
      expect(heading()).toBe('Ενέργεια για όλη τη μέρα')
    })

    it('shows in the outline and the settings as it is typed, and is undone in one step, from inside the preview too', async () => {
      const wrapper = await openWithCanvas('/_builder?node=template:home/hero')
      const field = () => wrapper.get<HTMLInputElement>('form [name="heading"]').element.value

      begin()
      typed('Νέα')
      await flushPromises()
      expect(field()).toBe('Νέα')
      expect(wrapper.findAll('[role="treeitem"]').some(item => item.text().startsWith('Νέα'))).toBe(true)
      typed('Νέα συλλογή')
      tell({ type: 'editing', ...HEADING, state: 'end' })
      await flushPromises()
      expect(heading()).toBe('Νέα συλλογή')

      tell({ type: 'history', step: 'undo' })
      await flushPromises()
      expect(field()).toBe('Ενέργεια για όλη τη μέρα')
      expect(useBuilderEditorStore().canUndo).toBe(false)
      tell({ type: 'history', step: 'redo' })
      expect(heading()).toBe('Νέα συλλογή')
    })

    it('is undone and redone by the keys of a Greek keyboard, which types other letters', async () => {
      await openWithCanvas()
      begin()
      typed('Νέα')
      tell({ type: 'editing', ...HEADING, state: 'end' })
      const press = async (key: string, code: string, shiftKey = false) => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key, code, ctrlKey: true, shiftKey, bubbles: true }))
        await flushPromises()
        return heading()
      }

      expect(await press('ζ', 'KeyZ')).toBe('Ενέργεια για όλη τη μέρα')
      expect(await press('Ζ', 'KeyZ', true)).toBe('Νέα')
      expect(await press('ζ', 'KeyZ')).toBe('Ενέργεια για όλη τη μέρα')
      expect(await press('υ', 'KeyY')).toBe('Νέα')
    })

    it('is as if nothing was typed once it is cancelled', async () => {
      await openWithCanvas()

      begin()
      typed('Νέα')
      tell({ type: 'editing', ...HEADING, state: 'cancel' })

      expect(heading()).toBe('Ενέργεια για όλη τη μέρα')
      expect([useBuilderEditorStore().canUndo, useBuilderEditorStore().canRedo]).toEqual([false, false])
    })

    it('is written as the translation of the language being edited, and starts from it', async () => {
      setTenant({ defaultLocale: 'el', availableLocales: ['el', 'en'] })
      await openWithCanvas('/_builder?locale=en')

      begin()
      typed('Energy all day')
      tell({ type: 'editing', ...HEADING, state: 'end' })

      expect(givenTexts()[0]).toMatchObject({ value: '' })
      expect(heading()).toBe('Ενέργεια για όλη τη μέρα')
      expect(useBuilderEditorStore().opened['template:home']!.copy.i18n).toEqual({ en: { hero: { '/heading': 'Energy all day' } } })
      begin()
      expect(givenTexts()[1]).toMatchObject({ value: 'Energy all day' })
    })

    it.each([
      ['longer than its setting takes', HEADING, 'Α'.repeat(2000)],
      ['of two lines, where it has one', HEADING, 'Νέα\nσυλλογή'],
      ['of another text than the one given', { node: 'hero', pointer: '/eyebrow' }, 'Νέα'],
    ])('is refused %s', async (_case, text, value) => {
      await openWithCanvas()

      begin()
      typed(value, text)

      expect(useBuilderEditorStore().canUndo).toBe(false)
    })

    it('is as long as its node takes it now: another layout ends it, and what no longer fits is refused aloud', async () => {
      const SUBHEADING = { node: 'hero', pointer: '/subheading' }
      const wrapper = await openWithCanvas()
      const store = useBuilderEditorStore()
      const set = async (path: string, value: string) => {
        store.change('template:home', setNodeSetting(store.opened['template:home']!.copy, 'hero', path, value))
        await flushPromises()
      }
      const subheading = () => findBuilderNode(store.opened['template:home']!.copy.draft, 'hero')!.settings.subheading

      begin(SUBHEADING)
      expect(givenTexts().at(-1)).toMatchObject({ maxLength: 500, multiline: true })
      typed('α'.repeat(501), SUBHEADING)
      expect(subheading()).toBeUndefined()
      tell({ type: 'editing', ...SUBHEADING, state: 'cancel' })

      await set('layout', 'split')
      begin(SUBHEADING)
      expect(givenTexts().at(-1)).toMatchObject({ maxLength: 1500 })
      typed('α'.repeat(400), SUBHEADING)
      await flushPromises()
      expect(givenTexts().at(-1)).not.toBeNull()

      await set('layout', 'ring')
      expect(givenTexts().at(-1)).toBeNull()
      typed('α'.repeat(700), SUBHEADING)
      tell({ type: 'editing', ...SUBHEADING, state: 'end' })
      await flushPromises()
      expect(subheading()).toBe('α'.repeat(400))
      expect(document.body.textContent).toContain(texts.t('editing.refused'))
      expect(wrapper.text()).not.toContain(texts.t('editing.lines'))
    })

    it('is given once, however often it was asked for, and ended by its own end alone', async () => {
      await openWithCanvas()

      begin()
      begin()
      expect(givenTexts()).toHaveLength(1)
      tell({ type: 'editing', node: 'hero-primaryButton', pointer: '/label', state: 'cancel' })
      typed('Νέα')
      expect(heading()).toBe('Νέα')
    })

    it('is refused once it is over, or was never given', async () => {
      await openWithCanvas()

      typed('Νέα')
      begin()
      tell({ type: 'editing', ...HEADING, state: 'end' })
      typed('Νέα')

      expect(useBuilderEditorStore().canUndo).toBe(false)
    })

    it.each([
      ['moved', (copy: BuilderWorkingCopy) => moveNode(copy, 'hero', 1)],
      ['removed', (copy: BuilderWorkingCopy) => removeNode(copy, 'hero')],
    ])('is ended when its node is %s meanwhile, and what is typed of it after is no change', async (_how, change) => {
      await openWithCanvas()
      const store = useBuilderEditorStore()
      begin()
      typed('Νέα')
      await flushPromises()
      expect(givenTexts()).toHaveLength(1)

      store.change('template:home', change(store.opened['template:home']!.copy))
      await flushPromises()
      expect(givenTexts().at(-1)).toBeNull()

      tell({ type: 'editing', ...HEADING, state: 'end' })
      const now = store.opened['template:home']!.copy
      typed('Αργά')
      expect(store.opened['template:home']!.copy).toEqual(now)
    })

    it('is forgotten when the preview starts anew, and what was sent stays', async () => {
      const wrapper = await openWithCanvas()
      begin()
      typed('Νέα')

      tell({ type: 'ready' })
      typed('Αργά')
      await flushPromises()

      expect(heading()).toBe('Νέα')
      expect(wrapper.text()).not.toContain(texts.t('editing.line'))
    })

    it('has nothing of the editor over it, and says how it ends and that it is full', async () => {
      const wrapper = await openWithCanvas('/_builder?node=template:home/hero')
      tell({ type: 'boxes', hover: box('grid'), selected: box('hero'), changed: [], closes: [], pressed: null })
      begin()
      await flushPromises()

      expect(wrapper.find('[data-builder-outline]').exists()).toBe(false)
      expect(wrapper.find('[data-builder-insert]').exists()).toBe(false)
      // The outline's own toolbar stays.
      expect(wrapper.findAll('[role="toolbar"]')).toHaveLength(1)
      expect(wrapper.get('.nuxt-announcer').text()).toBe(texts.t('editing.line'))

      const max = (givenTexts()[0] as BuilderCanvasText).maxLength
      tell({ type: 'editing', ...HEADING, state: 'full' })
      await flushPromises()
      expect(wrapper.get('.nuxt-announcer').text()).toBe(texts.t('editing.full', { max }))
      expect(wrapper.text()).toContain(texts.t('editing.full', { max }))
      tell({ type: 'editing', ...HEADING, state: 'room' })
      await flushPromises()
      expect(wrapper.text()).toContain(texts.t('editing.line'))

      tell({ type: 'editing', ...HEADING, state: 'end' })
      await flushPromises()
      expect(wrapper.find('[data-builder-outline="selected"]').exists()).toBe(true)
      expect(wrapper.text()).not.toContain(texts.t('editing.line'))
    })

    it('is not ended by a save of the theme, and is by another theme', async () => {
      const theme = themeDefaultsFor('volt')
      const themeDocument = (settings: ThemeSettings) => ({ ...detail(BUILDER_THEME_DOCUMENT, 'theme', { settings, sections: {}, order: [] }), kind: 'theme' as const })
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': [...LIST, row(BUILDER_THEME_DOCUMENT, 'theme')],
        '/api/builder/presence': NOBODY_ELSE,
        '/api/builder/whats-new': { unread: 0, url: 'https://api.example.com/whats-new/' },
        ...Object.fromEntries([HOME, HEADER, FOOTER, themeDocument(theme)].map(document => [documentUrl(document.key), document])),
      })
      await openWithCanvas()
      const store = useBuilderEditorStore()
      const themes = () => commands().filter(({ type }) => type === 'theme')
      begin()

      // As the autosave does: the same copy, in a new object.
      store.acceptSaved(BUILDER_THEME_DOCUMENT, themeDocument(theme), structuredClone(store.opened[BUILDER_THEME_DOCUMENT]!.copy))
      store.rebase(BUILDER_THEME_DOCUMENT, 9)
      await flushPromises()
      expect(themes()).toEqual([])

      const other = structuredClone(theme)
      other.colors.light.accent = '#B3694B'
      store.takeTheirs(BUILDER_THEME_DOCUMENT, themeDocument(other))
      await flushPromises()
      expect(themes().map(({ settings }) => settings.colors.light.accent)).toEqual(['#B3694B'])
      // A preview that starts anew has none yet.
      tell({ type: 'ready' })
      expect(themes()).toHaveLength(2)
    })

    it('gives the preview the documents as they are at every end, for the page to draw them', async () => {
      await openWithCanvas()
      begin()
      const before = commands().filter(({ type }) => type === 'documents').length

      tell({ type: 'editing', ...HEADING, state: 'cancel' })

      expect(commands().filter(({ type }) => type === 'documents')).toHaveLength(before + 1)
    })

    it('opens its setting in the panel, with the keyboard in it, where the browser cannot type over it', async () => {
      const wrapper = await openWithCanvas('/_builder?node=template:home/grid')
      const focused = vi.spyOn(HTMLInputElement.prototype, 'focus')

      tell({ type: 'editing', ...HEADING, state: 'panel' })

      await vi.waitFor(() => expect(focused).toHaveBeenCalled())
      expect(focused.mock.contexts).toEqual([wrapper.get<HTMLInputElement>('form [name="heading"]').element])
      expect(useRoute().query.node).toBe('template:home/hero')
    })
  })

  it('tells the preview the node selected in a section group it draws around the page', async () => {
    await openWithCanvas('/_builder?node=group:header/menu')

    tell({ type: 'ready' })

    expect(selections()).toEqual(['menu'])
  })

  it('outlines the section under the pointer and the selected one, with the selection\'s toolbar', async () => {
    const wrapper = await openWithCanvas('/_builder?node=template:home/hero')

    tell({ type: 'boxes', hover: box('grid'), selected: box('hero'), changed: [], closes: [], pressed: null })
    await flushPromises()

    expect(wrapper.find('[data-builder-outline="hover"]').exists()).toBe(true)
    expect(wrapper.find('[data-builder-outline="selected"]').exists()).toBe(true)
    expect(wrapper.findAll('[role="toolbar"]')).toHaveLength(2)

    tell({ type: 'boxes', hover: null, selected: null, changed: [], closes: [], pressed: null })
    await flushPromises()
    expect(wrapper.find('[data-builder-outline]').exists()).toBe(false)
  })

  it.each([
    // Its place is above the element at 443, as high as it may be, or lower where a closing button is.
    ['off the button that closes a window over the element', { x: 200, y: 367 }, 473 + BUILDER_CANVAS_TOOLBAR.gap],
    ['where it was, with that button beside it', { x: 100 + BUILDER_CANVAS_TOOLBAR.width, y: 367 }, 443 - BUILDER_CANVAS_TOOLBAR.height - BUILDER_CANVAS_TOOLBAR.gap],
    ['where it was, with that button before it', { x: 68, y: 367 }, 443 - BUILDER_CANVAS_TOOLBAR.height - BUILDER_CANVAS_TOOLBAR.gap],
  ])('stands the selection\'s toolbar %s', async (_, close, top) => {
    pane.size = { width: 1200, height: 800 }
    try {
      const wrapper = await openWithCanvas('/_builder?node=template:home/hero&device=full')
      tell({ type: 'boxes', hover: null, selected: { node: 'hero', x: 100, y: 443, width: 500, height: 30 }, changed: [], closes: [{ node: 'w-trigger', width: 32, height: 32, ...close }], pressed: null })
      await flushPromises()

      const outline = wrapper.get('[data-builder-outline="selected"]').element
      const over = wrapper.findAll<HTMLElement>('[role="toolbar"]').map(({ element }) => element.closest<HTMLElement>('[style*="top"]')).filter(place => place !== null && place !== outline)
      expect(over.map(place => [place!.style.left, place!.style.top])).toEqual([['100px', `${top}px`]])
    }
    finally {
      pane.size = undefined
    }
  })

  // The second press of a double click would be the toolbar's, which copies, hides or removes the section.
  it('stands the selection\'s toolbar off the place just pressed, in a section as high as the pane', async () => {
    pane.size = { width: 1200, height: 800 }
    try {
      const wrapper = await openWithCanvas('/_builder?node=template:home/hero&device=full')
      tell({ type: 'boxes', hover: null, selected: { node: 'hero', x: 0, y: 0, width: 1200, height: 900 }, changed: [], closes: [], pressed: { node: 'hero', x: 60, y: 30, width: BUILDER_CANVAS_PRESS_SIZE, height: BUILDER_CANVAS_PRESS_SIZE } })
      await flushPromises()

      const over = wrapper.findAll<HTMLElement>('[role="toolbar"]').flatMap(({ element }) => element.closest<HTMLElement>('[style*="top"]')?.style.top ?? [])
      expect(over).toEqual([`${30 + BUILDER_CANVAS_PRESS_SIZE + BUILDER_CANVAS_TOOLBAR.gap}px`])
    }
    finally {
      pane.size = undefined
    }
  })

  it('outlines the selection for STAFF, with no toolbar to change it', async () => {
    const wrapper = await openWithCanvas('/_builder?node=template:home/hero', { ...session, staff: { ...session.staff, role: 'staff' } })

    tell({ type: 'boxes', hover: null, selected: box('hero'), changed: [], closes: [], pressed: null })
    await flushPromises()

    expect(wrapper.find('[data-builder-outline="selected"]').exists()).toBe(true)
    expect(wrapper.find('[role="toolbar"]').exists()).toBe(false)
  })

  describe('adding from the preview', () => {
    const points = (wrapper: Awaited<ReturnType<typeof openWithCanvas>>) =>
      wrapper.findAll('[data-builder-insert]').map(point => point.attributes('aria-label'))

    it('offers to add a section below the one under the pointer, and above the first', async () => {
      const wrapper = await openWithCanvas()

      tell({ type: 'boxes', hover: box('grid'), selected: null, changed: [], closes: [], pressed: null })
      await flushPromises()
      expect(points(wrapper)).toEqual(['Προσθήκη ενότητας κάτω από: Πλέγμα προϊόντων'])

      tell({ type: 'boxes', hover: box('hero'), selected: null, changed: [], closes: [], pressed: null })
      await flushPromises()
      expect(points(wrapper)).toEqual(['Προσθήκη ενότητας κάτω από: Ενέργεια για όλη τη μέρα', 'Προσθήκη ενότητας πάνω από: Ενέργεια για όλη τη μέρα'])
    })

    it('opens the library at the place the point names', async () => {
      const wrapper = await openWithCanvas()
      tell({ type: 'boxes', hover: box('grid'), selected: null, changed: [], closes: [], pressed: null })
      await flushPromises()

      await wrapper.get('[data-builder-insert]').trigger('click')

      expect(useBuilderLibraryStore().target).toEqual({ documentKey: 'template:home', index: 2 })
    })

    it('keeps a point while the pointer is on it, though it left the frame', async () => {
      const wrapper = await openWithCanvas()
      tell({ type: 'boxes', hover: box('grid'), selected: null, changed: [], closes: [], pressed: null })
      await flushPromises()

      await wrapper.get('[data-builder-insert]').trigger('mouseenter')
      tell({ type: 'boxes', hover: null, selected: null, changed: [], closes: [], pressed: null })
      await flushPromises()
      expect(points(wrapper)).toHaveLength(1)

      await wrapper.get('[data-builder-insert]').trigger('mouseleave')
      tell({ type: 'boxes', hover: null, selected: null, changed: [], closes: [], pressed: null })
      await flushPromises()
      expect(points(wrapper)).toEqual([])
    })

    it('offers STAFF nowhere to add', async () => {
      const wrapper = await openWithCanvas('/_builder', { ...session, staff: { ...session.staff, role: 'staff' } })

      tell({ type: 'boxes', hover: box('grid'), selected: null, changed: [], closes: [], pressed: null })
      await flushPromises()

      expect(points(wrapper)).toEqual([])
    })
  })

  it('draws the page at a device\'s width, kept in the address', async () => {
    const wrapper = await openWithCanvas()

    await wrapper.get('button[aria-label="Κινητό"]').trigger('click')
    await flushPromises()

    await navigated(() => expect(useRoute().query.device).toBe('phone'))
    expect(wrapper.get('iframe').attributes('style')).toContain(`width: ${BUILDER_PREVIEW_DEVICES.phone}px`)
    expect(wrapper.get('button[aria-label="Κινητό"]').attributes('aria-pressed')).toBe('true')
  })
})

describe('editing the structure of a page', () => {
  const DRAFT_URL = `${documentUrl('template:home')}/draft`
  const HERO = '/_builder?node=template:home/hero'

  /** The rows of "This page". */
  const pageRows = (wrapper: Awaited<ReturnType<typeof open>>) => outline(wrapper)[PAGE_TREE]!.rows

  const button = (wrapper: Awaited<ReturnType<typeof open>>, label: string) => wrapper.get(`button[aria-label="${label}"]`)

  /** Saves what waits, now, and lets the request finish. */
  async function saveNow() {
    useBuilderAutosaveStore().flush()
    await flushPromises()
  }

  const clickInDocument = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.trim() === text)!.click()

  beforeEach(() => {
    api.routes({
      ...BRAND_GUIDE_ROUTE,
      '/api/builder/documents': LIST,
      '/api/builder/presence': NOBODY_ELSE,
      [documentUrl('template:home')]: HOME,
      [documentUrl('group:header')]: HEADER,
      [documentUrl('group:footer')]: FOOTER,
      [DRAFT_URL]: (_url: string, options: { body: { draft: unknown, i18n: unknown } }) => ({ ...HOME, draftRevision: 3, draft: options.body.draft, i18n: options.body.i18n }),
      '/api/builder/link-search': { results: [{ kind: 'category', id: 7, label: 'Καλώδια', slug: 'kalodia', active: true }] },
      '/api/builder/link-labels': { category: { 7: { label: 'Καλώδια', active: true } } },
    })
  })

  it('moves the selected section from its toolbar, and saves the page against its revision', async () => {
    const wrapper = await open(HERO)
    const { held } = usePageHold()

    await button(wrapper, 'Μετακίνηση κάτω').trigger('click')
    // Nothing was typed: only the hold keeps the page from being loaded again under it.
    expect(held.value).toBe(true)
    await saveNow()
    await vi.waitFor(() => expect(held.value).toBe(false))

    expect(pageRows(wrapper)[0]).toBe('Πλέγμα προϊόντων')
    const [call] = api.callsTo(DRAFT_URL)
    expect(call!.options).toMatchObject({ method: 'PUT', headers: { 'If-Match': '2' } })
    expect(call!.options.body.draft.order).toEqual(['grid', 'hero', 'news'])
    await vi.waitFor(() => expect(wrapper.get('[role="status"]').text()).toContain('Αποθηκεύτηκε'))
  })

  it('keeps the first section from moving up', async () => {
    const wrapper = await open(HERO)

    expect(button(wrapper, 'Μετακίνηση πάνω').attributes('disabled')).toBeDefined()
  })

  it('hides a section from shoppers and shows it again', async () => {
    const wrapper = await open(HERO)

    await button(wrapper, 'Απόκρυψη από τους πελάτες').trigger('click')
    expect(pageRows(wrapper)[0]).toContain('Κρυφό')

    await button(wrapper, 'Εμφάνιση στους πελάτες').trigger('click')
    expect(pageRows(wrapper)[0]).not.toContain('Κρυφό')
  })

  it('duplicates a section right after it, and selects the copy', async () => {
    const wrapper = await open(HERO)

    await button(wrapper, 'Αντιγραφή').trigger('click')
    await flushPromises()

    expect(pageRows(wrapper).slice(0, 2)).toEqual(['Ενέργεια για όλη τη μέρα, Κεντρικό banner', 'Ενέργεια για όλη τη μέρα, Κεντρικό banner'])
    await navigated(() => expect(String(useRoute().query.node)).toMatch(/^template:home\/(?!hero$)/))
  })

  it('removes a section only once confirmed, and undo brings it back', async () => {
    const wrapper = await open(HERO)

    await button(wrapper, 'Αφαίρεση').trigger('click')
    await flushPromises()
    expect(pageRows(wrapper)).toHaveLength(3)
    ;[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(item => item.textContent?.trim() === 'Αφαίρεση')!.click()
    await flushPromises()

    expect(pageRows(wrapper)).toEqual(['Πλέγμα προϊόντων', 'Εγγραφή στο newsletter, Κρυφό'])
    await button(wrapper, 'Αναίρεση').trigger('click')
    expect(pageRows(wrapper)[0]).toBe('Ενέργεια για όλη τη μέρα, Κεντρικό banner')
  })

  describe('adding from the library', () => {
    /** The library's rows, by their names, in the order it shows them. */
    const rows = () => [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] [role="option"]')]
    const nameOf = (row: HTMLElement) => row.querySelector('[data-slot="itemLabel"]')!.textContent!.trim()
    const rowNames = () => rows().map(nameOf)
    const row = (name: string) => rows().find(item => nameOf(item) === name)!
    const groupNames = () => [...document.querySelectorAll('[role="dialog"] [role="group"]')].map(group => group.querySelector('[data-slot="label"]')?.textContent?.trim())
    const search = () => document.querySelector<HTMLInputElement>('[role="dialog"] input')!
    async function look(words: string): Promise<void> {
      search().value = words
      search().dispatchEvent(new Event('input'))
      await flushPromises()
    }
    async function press(key: string): Promise<void> {
      search().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await flushPromises()
    }
    const highlighted = () => rows().filter(item => item.id === search().getAttribute('aria-activedescendant')).map(nameOf)

    it('opens on the page\'s sections only, from the "+" of its heading', async () => {
      const wrapper = await open()

      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()

      expect(document.querySelector('[role="dialog"]')!.textContent).toContain('Προσθήκη ενότητας')
      expect(rowNames()).toContain('Συχνές ερωτήσεις')
      expect(rowNames()).not.toContain('Μενού κεφαλίδας')
    })

    it('adds a section at the end with what its preset holds, selects it and saves it', async () => {
      const wrapper = await open()
      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()

      row('Συχνές ερωτήσεις').click()
      await flushPromises()
      await saveNow()

      const sent = api.callsTo(DRAFT_URL).at(-1)!.options.body.draft
      const added = sent.order.at(-1)
      expect(sent.order.slice(0, 3)).toEqual(['hero', 'grid', 'news'])
      expect(sent.sections[added]).toMatchObject({ type: 'faq@3', settings: {} })
      // Its three questions and the contact part, which the section makes with itself.
      expect(sent.sections[added].blockOrder).toHaveLength(4)
      const blocks = Object.entries<{ type: string }>(sent.sections[added].blocks)
      expect(blocks.filter(([, block]) => block.type === 'faq_item@1')).toHaveLength(3)
      expect(blocks.find(([id]) => id === `${added}-contactButton`)?.[1]).toEqual({ type: 'button@1', settings: {} })
      expect(blocks.find(([, block]) => block.type === 'faq_item@1')?.[1]).toEqual({ type: 'faq_item@1', settings: { question: 'Η ερώτηση του πελάτη', answer: 'Η απάντησή σας.' } })
      await navigated(() => expect(useRoute().query.node).toBe(`template:home/${added}`))
      expect(document.querySelector('[role="dialog"]')).toBeNull()
    })

    it('finds a section by its name, with or without accents', async () => {
      const wrapper = await open()
      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()

      await look('ερωτησεις')

      expect(rowNames()[0]).toBe('Συχνές ερωτήσεις')
      expect(row('Συχνές ερωτήσεις').textContent).toContain(labels.blocks.faq.description)
      expect(groupNames()).toEqual([undefined])

      // What is shown follows the search, row by row.
      await look('χάρτης')
      expect(rowNames()).toEqual(['Χάρτης τοποθεσίας'])
      expect(row('Χάρτης τοποθεσίας').textContent).toContain(labels.blocks.location_map.description)
      expect(document.querySelector('[role="dialog"] [role="status"]')!.textContent!.trim()).toBe(componentTexts(librarySource, 'Library.vue').t('count', { count: 1 }))

      // All of them, however many a short word finds.
      await look('σε')
      expect(rows().length).toBeGreaterThan(12)
      expect(document.querySelector('[role="dialog"] [role="status"]')!.textContent!.trim()).toBe(componentTexts(librarySource, 'Library.vue').t('count', { count: rows().length }))

      await look('ξψω')
      expect(rows()).toEqual([])
      expect(document.querySelector('[role="dialog"]')!.textContent).toContain(componentTexts(librarySource, 'Library.vue').t('none.title'))
    })

    it('lists the sections under their categories, with what was added last on top, each once', async () => {
      const wrapper = await open()
      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()
      expect(groupNames().slice(0, 2)).toEqual([labels.categories.hero, labels.categories.products])
      row('Συχνές ερωτήσεις').click()
      await flushPromises()

      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()

      expect(groupNames().slice(0, 2)).toEqual([componentTexts(librarySource, 'Library.vue').t('recent'), labels.categories.hero])
      expect(rowNames()[0]).toBe('Συχνές ερωτήσεις')
      expect(rowNames().filter(name => name === 'Συχνές ερωτήσεις')).toHaveLength(1)
    })

    it('lists nothing as added last once the editor was closed', async () => {
      const wrapper = await open()
      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()
      row('Συχνές ερωτήσεις').click()
      await flushPromises()
      expect(useBuilderLibraryStore().used).toEqual(['faq'])

      wrapper.unmount()
      const again = await open()
      await button(again, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()

      expect(groupNames()[0]).toBe(labels.categories.hero)
    })

    it('reaches a refused section by keyboard, with its reason, and adds nothing on Enter', async () => {
      setTenantFeatures({ loyalty: false })
      const wrapper = await open()
      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()
      await look('loyalty')
      expect(highlighted()).toEqual(['Loyalty'])

      await press('Enter')

      expect(pageRows(wrapper)).toHaveLength(3)
      expect(row('Loyalty').getAttribute('aria-selected')).toBe('false')
      expect(useBuilderLibraryStore().used).toEqual([])
    })

    it('adds the section the arrow keys are on with Enter', async () => {
      const wrapper = await open()
      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()
      const second = rowNames()[1]!
      await press('Home')
      await press('ArrowDown')
      expect(highlighted()).toEqual([second])

      await press('Enter')

      expect(pageRows(wrapper)).toHaveLength(4)
      expect(document.querySelector('[role="dialog"]')).toBeNull()
    })

    it('keeps the arrow keys\' place when a save is answered under the open list, and still shows what it can no longer take', async () => {
      const wrapper = await open()
      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()
      const second = rowNames()[1]!
      await press('Home')
      await press('ArrowDown')
      const store = useBuilderEditorStore()
      const { documentKey } = useBuilderLibraryStore().target!

      const { meta, copy } = store.opened[documentKey]!
      store.acceptSaved(documentKey, { ...makeBuilderDocumentRow({ key: documentKey, draftRevision: meta.draftRevision + 1 }), draft: copy.draft, i18n: copy.i18n, draftCatalogueHash: 'h' }, copy)
      await flushPromises()
      expect(highlighted()).toEqual([second])

      setTenantFeatures({ loyalty: false })
      await flushPromises()
      expect(row('Loyalty').getAttribute('aria-disabled')).toBe('true')
    })

    it('shows a section whose store feature is off, says why, and adds nothing', async () => {
      setTenantFeatures({ loyalty: false })
      const wrapper = await open()
      await button(wrapper, 'Προσθήκη ενότητας: Αυτή η σελίδα').trigger('click')
      await flushPromises()

      const refused = row('Loyalty')
      expect(refused.getAttribute('aria-disabled')).toBe('true')
      expect(refused.textContent).toContain(componentTexts(librarySource, 'Library.vue').t('refusal.feature', { feature: labels.features.loyalty }))
      refused.click()
      await flushPromises()

      expect(pageRows(wrapper)).toHaveLength(3)
      expect(document.querySelector('[role="dialog"]')).not.toBeNull()
    })

    it('adds a block inside the selected section, offering only what it takes', async () => {
      const wrapper = await open(HERO)

      await button(wrapper, 'Προσθήκη μέσα').trigger('click')
      await flushPromises()

      expect(rowNames()).toEqual(['Αριθμός'])
      row('Αριθμός').click()
      await flushPromises()
      expect(useBuilderEditorStore().opened['template:home']!.copy.draft.sections.hero!.blockOrder).toHaveLength(5)
    })

    it('adds a section right below the selected one', async () => {
      const wrapper = await open(HERO)

      await button(wrapper, 'Προσθήκη από κάτω').trigger('click')
      await flushPromises()
      row('Διαχωριστικό').click()
      await flushPromises()

      const order = useBuilderEditorStore().opened['template:home']!.copy.draft.order
      expect(order).toHaveLength(4)
      expect(order[0]).toBe('hero')
      expect(order.slice(2)).toEqual(['grid', 'news'])
    })
  })

  describe('a section whose store feature is off', () => {
    const NEWS = '/_builder?node=template:home/news'
    const FEATURES_URL = '/api/builder/features'
    const TURN_ON_URL = 'https://api.webside.gr/el/admin/extra_settings/setting/12/change/'

    beforeEach(() => {
      setTenantFeatures({ newsletter: false })
      clearNuxtData()
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        '/api/builder/presence': NOBODY_ELSE,
        [documentUrl('template:home')]: HOME,
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [FEATURES_URL]: { features: { newsletter: { on: false, turnOnUrl: TURN_ON_URL } } },
      })
    })

    afterEach(() => {
      setTenant()
    })

    it('asks where the feature is turned on only once a feature-off node is selected, and offers to, in the store admin', async () => {
      const wrapper = await open(HERO)
      expect(api.callsTo(FEATURES_URL)).toHaveLength(0)

      await wrapper.findAll('[role="treeitem"]').find(item => item.text().startsWith('Εγγραφή στο newsletter'))!.trigger('click')
      await vi.waitFor(() => expect(wrapper.text()).toContain('Χρειάζεται το newsletter, που είναι κλειστό σε αυτό το κατάστημα'))
      await flushPromises()

      const turnOn = wrapper.findAll('a').find(item => item.text().includes('Ενεργοποιήστε το newsletter'))!
      expect(turnOn.attributes('href')).toBe(TURN_ON_URL)
      expect(turnOn.attributes('target')).toBe('_blank')
      expect(wrapper.text()).toContain('ενεργοποιήστε τη λειτουργία στις ρυθμίσεις του καταστήματος')
      expect(api.callsTo(FEATURES_URL)).toHaveLength(1)
    })

    it('offers no way to turn it on when the store answers none (the plan keeps it off, or the role may not)', async () => {
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        '/api/builder/presence': NOBODY_ELSE,
        [documentUrl('template:home')]: HOME,
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [FEATURES_URL]: { features: { newsletter: { on: false, turnOnUrl: null } } },
      })
      const wrapper = await open(NEWS)
      await vi.waitFor(() => expect(wrapper.text()).toContain('Χρειάζεται το newsletter, που είναι κλειστό σε αυτό το κατάστημα'))
      await flushPromises()

      expect(api.callsTo(FEATURES_URL)).toHaveLength(1)
      expect(wrapper.text()).not.toContain('Ενεργοποιήστε')
      expect(wrapper.text()).toContain('ζητήστε να ανοίξει η λειτουργία')
    })

    it('says so on the node when its feature is off, and removes it in one click', async () => {
      const wrapper = await open(NEWS)

      await vi.waitFor(() => expect(wrapper.text()).toContain('Χρειάζεται το newsletter, που είναι κλειστό σε αυτό το κατάστημα'))
      await wrapper.findAll('button').find(item => item.text() === 'Αφαίρεση' && item.element.closest('[role="alert"], [data-slot="root"]'))!.trigger('click')
      await flushPromises()

      expect(pageRows(wrapper)).toEqual(['Ενέργεια για όλη τη μέρα, Κεντρικό banner', 'Πλέγμα προϊόντων'])
    })
  })

  it('offers STAFF no change at all', async () => {
    const wrapper = await open(HERO, { ...session, staff: { ...session.staff, role: 'staff' } })

    expect(wrapper.find('[role="toolbar"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Αναίρεση"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label^="Προσθήκη ενότητας"]').exists()).toBe(false)
    expect(wrapper.find('[data-builder-drag]').exists()).toBe(false)
  })

  describe('dragging in the outline', () => {
    /** The page's tree, its rows' list items, and the Sortable.js instance on it. */
    function pageTree(wrapper: Awaited<ReturnType<typeof open>>) {
      const list = wrapper.findAll('nav[aria-label="Δομή σελίδας"] section')[PAGE_TREE]!.get('[role="tree"]').element as HTMLElement
      const sortable = Sortable.get(list)!
      return { list, rows: () => [...list.children] as HTMLElement[], options: sortable.options }
    }

    /** What Sortable.js does on a drop: the row moved in the page, then its events. */
    function drop(tree: ReturnType<typeof pageTree>, from: number, to: number) {
      const item = tree.rows()[from]!
      tree.options.onStart!({ item } as SortableEvent)
      const rest = tree.rows().filter(row => row !== item)
      tree.list.insertBefore(item, rest[to] ?? null)
      tree.options.onUpdate!({ item, from: tree.list, oldIndex: from, newIndex: to } as SortableEvent)
      tree.options.onEnd!({ item } as SortableEvent)
    }

    const announced = (wrapper: Awaited<ReturnType<typeof open>>) => wrapper.get('.nuxt-announcer').text()

    it('moves a section dropped among the sections, saves it and says where it went', async () => {
      const wrapper = await open()
      const tree = pageTree(wrapper)

      drop(tree, 0, 2)
      await saveNow()

      expect(pageRows(wrapper)).toEqual(['Πλέγμα προϊόντων', 'Εγγραφή στο newsletter, Κρυφό', 'Ενέργεια για όλη τη μέρα, Κεντρικό banner'])
      expect(api.callsTo(DRAFT_URL)[0]!.options.body.draft.order).toEqual(['grid', 'news', 'hero'])
      expect(announced(wrapper)).toBe('Ενέργεια για όλη τη μέρα: μετακινήθηκε στη θέση 3 από 3')
    })

    it('lets a row be dropped beside its own siblings only, folding away the blocks while it is dragged', async () => {
      const wrapper = await open('/_builder?node=template:home/s1')
      const tree = pageTree(wrapper)
      const rows = tree.rows()
      const [hero, stat] = rows
      const grid = rows.find(row => row.textContent?.includes('Πλέγμα προϊόντων'))!

      tree.options.onStart!({ item: grid } as SortableEvent)
      await flushPromises()

      expect(tree.options.onMove!({ related: hero } as never, {} as never)).toBe(true)
      expect(tree.options.onMove!({ related: stat } as never, {} as never)).toBe(false)
      expect(stat!.classList.contains('hidden')).toBe(true)
      tree.options.onEnd!({ item: grid } as SortableEvent)
      await flushPromises()
      expect(stat!.classList.contains('hidden')).toBe(false)
    })

    it('says a move made from the toolbar too', async () => {
      const wrapper = await open(HERO)

      await button(wrapper, 'Μετακίνηση κάτω').trigger('click')
      await flushPromises()

      expect(announced(wrapper)).toBe('Ενέργεια για όλη τη μέρα: μετακινήθηκε στη θέση 2 από 3')
    })
  })

  describe('publishing', () => {
    const PUBLISH_URL = '/api/builder/publish'
    const CHECK_URL = '/api/builder/publish/check'
    const CHECK_OK = { ok: true, changed: ['template:home'], problems: [] }
    const SCHEDULES_URL = '/api/builder/schedules'
    const NO_SCHEDULES = { count: 0, results: [] }
    const RELEASE = { id: 9, number: 7, publishedAt: '2026-11-03T10:00:00+02:00', publishedBy: null, note: '', rolledBackFrom: null, versions: {}, documents: [{ key: 'template:home', versionNumber: 4, changed: true }] }

    /** Opens the publish dialog from the top bar. */
    async function openPublish(wrapper: Awaited<ReturnType<typeof open>>) {
      await wrapper.findAll('button').find(item => item.text() === 'Δημοσίευση')!.trigger('click')
      await flushPromises()
    }
    const dialogButton = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(item => item.textContent?.trim() === name)!

    it('saves the page first, then publishes what has changes, and says which release went live', async () => {
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        [documentUrl('template:home')]: HOME,
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: CHECK_OK,
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: NO_SCHEDULES,
        [DRAFT_URL]: (_url: string, options: { body: { draft: unknown, i18n: unknown } }) => ({ ...HOME, draftRevision: 3, hasUnpublishedChanges: true, draft: options.body.draft, i18n: options.body.i18n }),
        [PUBLISH_URL]: RELEASE,
      })
      const wrapper = await open(HERO)
      await button(wrapper, 'Απόκρυψη από τους πελάτες').trigger('click')

      await openPublish(wrapper)
      const picked = [...document.querySelectorAll<HTMLElement>('[role="dialog"] [role="checkbox"]')].map(box => box.getAttribute('aria-checked'))
      // The page (changed), the header and the footer (unchanged, so not picked).
      expect(picked).toEqual(['true', 'false', 'false', 'false'])
      dialogButton('Δημοσίευση τώρα').click()
      await vi.waitFor(() => expect(api.callsTo(PUBLISH_URL)).toHaveLength(1))
      await flushPromises()

      const order = api.mock.calls.map(([url]) => String(url)).filter(url => url === DRAFT_URL || url === PUBLISH_URL)
      expect(order).toEqual([DRAFT_URL, PUBLISH_URL])
      expect(api.callsTo(PUBLISH_URL)[0]!.options).toMatchObject({ method: 'POST', body: { documents: ['template:home'], note: '', revisions: { 'template:home': 3 } } })
      await vi.waitFor(() => expect(document.body.textContent).toContain(componentTexts(publishSource, 'Publish.vue').t('done.description', { number: 7 })))
    })

    it.each([
      ['a page of the design with nothing without its sections', 'template:about', []],
      ['a page the store made', 'page:lookbook', []],
      ['one whose every section is hidden', 'template:vision', [{ type: 'rich_text@1', disabled: true, settings: {} }]],
    ])('does not pick %s that nobody has written, says so where it is picked by hand, and publishes the header without it', async (_, key, held) => {
      const sections = Object.fromEntries(held.map((node, at) => [`s${at}`, node]))
      const never = { publishedVersion: null, hasUnpublishedChanges: true }
      const texts = componentTexts(publishSource, 'Publish.vue')
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': [...LIST, { ...row(key, key.split(':')[0]!), ...never }],
        [documentUrl(key)]: { ...detail(key, key.split(':')[0]!, { sections, order: Object.keys(sections) }), ...never },
        [documentUrl('group:header')]: { ...HEADER, hasUnpublishedChanges: true },
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: { ...CHECK_OK, changed: ['group:header'] },
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: NO_SCHEDULES,
        [PUBLISH_URL]: RELEASE,
      })
      const wrapper = await open(`/_builder?doc=${key}`)
      await openPublish(wrapper)
      const dialog = () => document.querySelector('[role="dialog"]')!.textContent!
      const boxes = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"] [role="checkbox"]')]
      // The page, the header, the phone's menu nobody has made, the footer.
      expect(boxes().map(box => box.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false'])
      expect(dialog()).toContain(texts.t('blank.item'))
      expect(dialog()).not.toContain(texts.t('blank.description'))

      boxes()[0]!.click()
      await vi.waitFor(() => expect(dialog()).toContain(texts.t('blank.description')))
      boxes()[0]!.click()
      await vi.waitFor(() => expect(dialog()).not.toContain(texts.t('blank.description')))
      dialogButton('Δημοσίευση τώρα').click()
      await vi.waitFor(() => expect(api.callsTo(PUBLISH_URL)).toHaveLength(1))
      expect(api.callsTo(PUBLISH_URL)[0]!.options.body.documents).toEqual(['group:header'])
    })

    it('says before publishing what Django’s check finds, by document, each with a way to its node, and holds the publish', async () => {
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        [documentUrl('template:home')]: { ...HOME, hasUnpublishedChanges: true },
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: { ok: false, changed: ['template:home'], problems: [{ document: 'template:home', path: '/sections/grid/settings/ctaLink', code: 'reference_not_found', message: 'Το προϊόν 12 δεν υπάρχει σε αυτό το κατάστημα.' }] },
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: NO_SCHEDULES,
        [PUBLISH_URL]: RELEASE,
      })
      const wrapper = await open()

      await openPublish(wrapper)
      await vi.waitFor(() => expect(document.body.textContent).toContain('Το προϊόν 12 δεν υπάρχει σε αυτό το κατάστημα.'))
      expect(api.callsTo(CHECK_URL)[0]!.options).toMatchObject({ method: 'POST', body: { documents: ['template:home'] } })
      expect(dialogButton('Δημοσίευση τώρα').disabled).toBe(true)
      dialogButton('Εμφάνιση').click()

      await navigated(() => expect(useRoute().query.node).toBe('template:home/grid'))
      expect(api.callsTo(PUBLISH_URL)).toHaveLength(0)
    })

    it('lists every problem Django found by document when it refuses the publish itself', async () => {
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        [documentUrl('template:home')]: { ...HOME, hasUnpublishedChanges: true },
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: CHECK_OK,
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: NO_SCHEDULES,
        [PUBLISH_URL]: failWith(400, makeBuilderDocumentInvalidError([
          makeBuilderProblem({ document: 'template:home', path: '/sections/grid/settings/ctaLink', code: 'reference_not_found', message: 'Το προϊόν 12 δεν υπάρχει σε αυτό το κατάστημα.', params: null }),
        ])),
      })
      const wrapper = await open()

      await openPublish(wrapper)
      dialogButton('Δημοσίευση τώρα').click()
      await vi.waitFor(() => expect(document.body.textContent).toContain('Το προϊόν 12 δεν υπάρχει σε αυτό το κατάστημα.'))
      dialogButton('Εμφάνιση').click()

      await navigated(() => expect(useRoute().query.node).toBe('template:home/grid'))
    })

    it('publishes nothing while a change cannot be saved, and says which', async () => {
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        [documentUrl('template:home')]: HOME,
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: CHECK_OK,
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: NO_SCHEDULES,
        [DRAFT_URL]: failWith(400, makeBuilderDocumentInvalidError([makeBuilderProblem({ document: null, path: '/sections/hero', code: 'invalid', message: 'Όχι.', params: null })])),
        [PUBLISH_URL]: RELEASE,
      })
      const wrapper = await open(HERO)
      await button(wrapper, 'Απόκρυψη από τους πελάτες').trigger('click')

      await openPublish(wrapper)
      dialogButton('Δημοσίευση τώρα').click()
      await vi.waitFor(() => expect(document.body.textContent).toContain('Δεν δημοσιεύτηκε τίποτα. Αποθηκεύστε πρώτα: Αρχική σελίδα.'))

      expect(api.callsTo(PUBLISH_URL)).toHaveLength(0)
    })

    it('hands a draft that moved since it was reviewed to the conflict dialog, and releases nothing', async () => {
      let theirs = false
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        [documentUrl('template:home')]: () => theirs ? { ...HOME, draftRevision: 6, hasUnpublishedChanges: true } : { ...HOME, hasUnpublishedChanges: true },
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: CHECK_OK,
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: NO_SCHEDULES,
        [PUBLISH_URL]: () => {
          theirs = true
          throw Object.assign(new Error('Conflict'), { status: 409, data: { code: 'revision_conflict', detail: 'x', currentRevision: 6, updatedBy: { id: 9, name: 'Nikos' }, updatedAt: '2026-11-03T10:00:00+02:00', agent: null } })
        },
      })
      const wrapper = await open()

      await openPublish(wrapper)
      dialogButton('Δημοσίευση τώρα').click()
      await vi.waitFor(() => expect(useBuilderAutosaveStore().stateOf('template:home')).toBe('conflict'))

      expect(api.callsTo(PUBLISH_URL)[0]!.options.body.revisions).toEqual({ 'template:home': 2 })
      expect(useBuilderAutosaveStore().conflict).toMatchObject({ key: 'template:home', currentRevision: 6 })
      expect(document.body.textContent).not.toContain('Η δημοσίευση δεν έγινε')
    })

    it('schedules the page for a time ahead, saved and checked now, and says when', async () => {
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        [documentUrl('template:home')]: { ...HOME, hasUnpublishedChanges: true },
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: CHECK_OK,
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: (_url: string, options: { method?: string, body: { documents: string[], scheduledFor: string, note: string } }) => options.method === 'POST'
          ? { id: 3, status: 'pending', documents: options.body.documents, scheduledFor: options.body.scheduledFor, note: '', scheduledBy: null, executedAt: null, release: null, failure: null, acknowledgedAt: null }
          : NO_SCHEDULES,
      })
      const wrapper = await open()

      await openPublish(wrapper)
      ;[...document.querySelectorAll<HTMLElement>('[role="dialog"] [role="radio"]')].find(radio => radio.closest('[data-slot="item"]')?.textContent?.includes('Σε συγκεκριμένη ώρα'))!.click()
      await flushPromises()
      expect(document.body.textContent).toContain('Στη δική σας ώρα')
      dialogButton('Προγραμματισμός').click()
      const scheduled = () => api.callsTo(SCHEDULES_URL).filter(call => call.options?.method === 'POST')
      await vi.waitFor(() => expect(scheduled()).toHaveLength(1))

      const { body } = scheduled()[0]!.options
      expect(body.documents).toEqual(['template:home'])
      expect(body.revisions).toEqual({ 'template:home': 2 })
      // The time picked (two whole hours ahead to begin with), with an explicit offset (UTC).
      expect(body.scheduledFor).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:00:00\.000Z$/)
      expect(Date.parse(body.scheduledFor)).toBeGreaterThan(Date.now())
      expect(api.callsTo('/api/builder/publish')).toHaveLength(0)
      await vi.waitFor(() => expect(document.body.textContent).toContain('Θα δημοσιευτεί στις'))
    })

    it('lists the publishes still to come, each cancellable, and the failed ones with why, until they are seen', async () => {
      const PENDING = { id: 3, status: 'pending', documents: ['template:home'], scheduledFor: '2026-11-20T08:00:00Z', note: 'Black Friday', scheduledBy: { id: 7, name: 'Maria' }, executedAt: null, release: null, failure: null, acknowledgedAt: null }
      const FAILED = { ...PENDING, id: 4, status: 'failed', note: '', scheduledFor: '2026-11-01T08:00:00Z', failure: [{ document: 'template:home', path: '/sections/grid/settings/ctaLink', code: 'reference_not_found', message: 'Το προϊόν 12 δεν υπάρχει σε αυτό το κατάστημα.' }] }
      const SEEN = { ...FAILED, id: 5, acknowledgedAt: '2026-11-01T09:00:00Z', failure: [{ document: null, path: '/order', code: 'x', message: 'Ήδη ειδωμένο.' }] }
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        [documentUrl('template:home')]: { ...HOME, hasUnpublishedChanges: true },
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: CHECK_OK,
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: (_url: string, options: { query: { status: string } }) => ({ count: 1, results: options.query.status === 'pending' ? [PENDING] : [FAILED, SEEN] }),
        [`${SCHEDULES_URL}/3`]: { ...PENDING, status: 'cancelled' },
        [`${SCHEDULES_URL}/4/acknowledge`]: { ...FAILED, acknowledgedAt: '2026-11-03T09:00:00Z' },
      })
      const wrapper = await open()

      await openPublish(wrapper)
      await vi.waitFor(() => expect(document.body.textContent).toContain('Black Friday · Maria'))
      expect(api.callsTo(SCHEDULES_URL).map(call => call.options.query)).toEqual([{ status: 'pending' }, { status: 'failed' }])
      expect(document.body.textContent).toContain('Το προϊόν 12 δεν υπάρχει σε αυτό το κατάστημα.')
      // One already seen is not listed again.
      expect(document.body.textContent).not.toContain('Ήδη ειδωμένο.')

      dialogButton('Ακύρωση').click()
      await vi.waitFor(() => expect(document.body.textContent).not.toContain('Black Friday'))
      expect(api.callsTo(`${SCHEDULES_URL}/3`)[0]!.options).toMatchObject({ method: 'DELETE' })

      dialogButton('Το είδα').click()
      await vi.waitFor(() => expect(document.body.textContent).not.toContain('Το προϊόν 12 δεν υπάρχει σε αυτό το κατάστημα.'))
      expect(api.callsTo(`${SCHEDULES_URL}/4/acknowledge`)[0]!.options).toMatchObject({ method: 'POST' })
      expect(document.body.textContent).not.toContain('Προγραμματισμένες δημοσιεύσεις')
    })

    it('warns of the notes a design left on the page, takes the person to one, and does not stop the publish', async () => {
      setTenant({ availableLocales: ['el', 'en'] })
      const publishTexts = componentTexts(publishSource, 'Publish.vue')
      const { document: story, i18n } = builderPageDesigns.get('story')!
      // One note as it was, one written over in Greek alone, and a heading that is finished copy.
      const belief = { ...story.sections.belief!, settings: { ...story.sections.belief!.settings, quote: 'Φτιάχνουμε ό,τι θα κρατούσαμε.', attribution: 'Μαρία, ιδιοκτήτρια' } }
      const changed = detail('template:home', 'template', { sections: { start: story.sections.start!, belief, contact: story.sections.contact! }, order: ['start', 'belief', 'contact'] })
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        [documentUrl('template:home')]: { ...changed, i18n: { en: { belief: i18n.en!.belief } }, hasUnpublishedChanges: true },
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [CHECK_URL]: CHECK_OK,
        '/api/builder/presence': NOBODY_ELSE,
        [SCHEDULES_URL]: NO_SCHEDULES,
      })
      const wrapper = await open()

      await openPublish(wrapper)
      await vi.waitFor(() => expect(document.body.textContent).toContain(publishTexts.t('notes.title', { count: 2 }, 2)))
      const rows = [...document.querySelectorAll('[role="dialog"] li')].filter(item => item.textContent!.includes(publishTexts.t('show')))
      expect(rows.map(item => item.querySelector('span')!.textContent)).toEqual(['Από πού ξεκινήσαμε', 'Απόσπασμα (English)'])
      // Each button says what it shows: read out in a list, "Show" twice says nothing.
      expect(rows.map(item => item.querySelector('button')!.getAttribute('aria-label'))).toEqual(['Εμφάνιση: Από πού ξεκινήσαμε', 'Εμφάνιση: Απόσπασμα (English)'])
      await vi.waitFor(() => expect(dialogButton('Δημοσίευση τώρα').disabled).toBe(false))

      rows[1]!.querySelector('button')!.click()
      await navigated(() => expect([useRoute().query.node, useRoute().query[BUILDER_EDITOR_QUERY.locale]]).toEqual(['template:home/belief', 'en']))
    })

    // The theme is a document like the page: every page draws with it, so
    // it is offered with the page and its groups, picked when it has
    // changes, and released now or at a time with them.
    describe('the theme', () => {
      const THEME_URL = documentUrl(BUILDER_THEME_DOCUMENT)
      const THEME_LABEL = labels.documents.theme
      const publishTexts = componentTexts(publishSource, 'Publish.vue')
      /** The warning's title for `count` failing warning rules, as the dialog words it. */
      const warningTitle = (count: number) => publishTexts.t('themeWarnings.title', { count }, count)
      /** What a contrast rule of a design is called in Greek: the catalogue's name. */
      const ruleName = (design: 'volt' | null, id: string) => themeContrastRulesFor(design).find(rule => rule.id === id)!.label.el
      const themeDocument = (settings: ThemeSettings, changed = true) => ({ ...detail(BUILDER_THEME_DOCUMENT, 'theme', { settings, sections: {}, order: [] }), hasUnpublishedChanges: changed })
      const THEME_CHECK = { ok: true, changed: [BUILDER_THEME_DOCUMENT], problems: [] }

      function routes(settings: ThemeSettings, extra: Record<string, unknown> = {}) {
        api.routes({
          ...BRAND_GUIDE_ROUTE,
          '/api/builder/documents': [...LIST, row(BUILDER_THEME_DOCUMENT, 'theme')],
          [documentUrl('template:home')]: HOME,
          [documentUrl('group:header')]: HEADER,
          [documentUrl('group:footer')]: FOOTER,
          [THEME_URL]: themeDocument(settings),
          [CHECK_URL]: THEME_CHECK,
          '/api/builder/presence': NOBODY_ELSE,
          [SCHEDULES_URL]: NO_SCHEDULES,
          [PUBLISH_URL]: { ...RELEASE, documents: [{ key: BUILDER_THEME_DOCUMENT, versionNumber: 2, changed: true }] },
          ...extra,
        })
      }

      /** Each entry of "What to publish": its name, and whether it is picked. */
      const entries = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"] [role="checkbox"]')]
        .map(box => [box.closest('[data-slot="item"]')?.textContent?.trim().split('Έχει')[0]!.split('Χωρίς')[0]!.trim(), box.getAttribute('aria-checked')])

      afterEach(() => {
        setTenant()
      })

      /** The editor in the page itself, so the focus can move into the theme panel. */
      async function openInPage() {
        const wrapper = await mountSuspended(framed(session), { route: '/_builder', attachTo: document.body })
        await vi.waitFor(() => expect(useBuilderEditorStore().status).not.toBe('loading'))
        await flushPromises()
        return wrapper
      }

      it('is offered with the page and its groups, picked when it has changes, and goes live with a publish now', async () => {
        setTenant({ schemaName: 'demo' })
        routes(themeDefaultsFor('volt'))
        const wrapper = await open()

        await openPublish(wrapper)
        expect(entries().at(-1)).toEqual([THEME_LABEL, 'true'])
        expect(entries().slice(0, -1).map(([, checked]) => checked)).toEqual(['false', 'false', 'false', 'false'])
        await vi.waitFor(() => expect(dialogButton('Δημοσίευση τώρα').disabled).toBe(false))
        dialogButton('Δημοσίευση τώρα').click()
        await vi.waitFor(() => expect(api.callsTo(PUBLISH_URL)).toHaveLength(1))

        expect(api.callsTo(CHECK_URL)[0]!.options).toMatchObject({ body: { documents: [BUILDER_THEME_DOCUMENT] } })
        expect(api.callsTo(PUBLISH_URL)[0]!.options).toMatchObject({ method: 'POST', body: { documents: [BUILDER_THEME_DOCUMENT] } })
      })

      it('cannot be picked when it has nothing to publish', async () => {
        setTenant({ schemaName: 'demo' })
        routes(themeDefaultsFor('volt'), { [THEME_URL]: themeDocument(themeDefaultsFor('volt'), false) })
        const wrapper = await open()

        await openPublish(wrapper)

        expect(entries().at(-1)).toEqual([THEME_LABEL, 'false'])
        const boxes = document.querySelectorAll<HTMLElement>('[role="dialog"] [role="checkbox"]')
        expect(boxes[boxes.length - 1]!.hasAttribute('data-disabled')).toBe(true)
      })

      it('is scheduled for a time on its own, the page having no changes, and listed by its name among the publishes to come', async () => {
        setTenant({ schemaName: 'demo' })
        const PENDING = { id: 5, status: 'pending', documents: [BUILDER_THEME_DOCUMENT], scheduledFor: '2026-11-20T08:00:00Z', note: '', scheduledBy: null, executedAt: null, release: null, failure: null, acknowledgedAt: null }
        routes(themeDefaultsFor('volt'), {
          [SCHEDULES_URL]: (_url: string, options: { method?: string, body: { documents: string[], scheduledFor: string } }) => options.method === 'POST'
            ? { ...PENDING, id: 6, documents: options.body.documents, scheduledFor: options.body.scheduledFor }
            : { count: 1, results: [PENDING] },
        })
        const wrapper = await open()

        await openPublish(wrapper)
        expect(entries().map(([, checked]) => checked)).toEqual(['false', 'false', 'false', 'false', 'true'])
        expect(document.querySelector('[role="dialog"] section')?.textContent).toContain(THEME_LABEL)
        ;[...document.querySelectorAll<HTMLElement>('[role="dialog"] [role="radio"]')].find(radio => radio.closest('[data-slot="item"]')?.textContent?.includes('Σε συγκεκριμένη ώρα'))!.click()
        await flushPromises()
        dialogButton('Προγραμματισμός').click()
        const scheduled = () => api.callsTo(SCHEDULES_URL).filter(call => call.options?.method === 'POST')
        await vi.waitFor(() => expect(scheduled()).toHaveLength(1))

        expect(scheduled()[0]!.options.body.documents).toEqual([BUILDER_THEME_DOCUMENT])
        expect(api.callsTo(PUBLISH_URL)).toHaveLength(0)
      })

      // webside's design keeps its body text readable: a failing error rule
      // is Django's refusal (`insufficient_contrast`), which holds the
      // publish and leads to the rule in the theme panel.
      it('lists Django\'s refusal of a failing error rule when the theme alone is picked, holds the publish, and leads to the rule', async () => {
        setTenant({ schemaName: 'webside' })
        const problem = { document: BUILDER_THEME_DOCUMENT, path: '/settings/colors/light/neutral/scale/700', code: 'insufficient_contrast', message: 'Η αντίθεση του κειμένου είναι 2.1:1, χρειάζεται 4.5:1.', params: { rule: 'body-text-light', ratio: '2.1', min: '4.5' } }
        routes(themeDefaultsFor(null), { [CHECK_URL]: { ok: false, changed: [BUILDER_THEME_DOCUMENT], problems: [problem] } })
        const wrapper = await openInPage()

        await openPublish(wrapper)
        await vi.waitFor(() => expect(document.body.textContent).toContain(`${THEME_LABEL}: ${problem.message}`))
        expect(entries().map(([, checked]) => checked)).toEqual(['false', 'false', 'false', 'false', 'true'])
        expect(dialogButton('Δημοσίευση τώρα').disabled).toBe(true)
        dialogButton('Εμφάνιση').click()

        await navigated(() => expect(useRoute().query.panel).toBe('theme'))
        await vi.waitFor(() => expect(document.activeElement?.id).toBe('theme-rule-body-text-light'))
        expect(api.callsTo(PUBLISH_URL)).toHaveLength(0)
      })

      // Volt's accent on its white page and on its muted ground: warning
      // rules, the editor's only.
      it('shows the failing warning rules at publish by name, and does not hold the publish', async () => {
        setTenant({ schemaName: 'demo' })
        const pale = themeDefaultsFor('volt')
        pale.colors.light.accent = '#ffff00'
        routes(pale)
        const wrapper = await open()

        await openPublish(wrapper)
        expect(document.body.textContent).toContain(warningTitle(4))
        for (const id of ['accent-light', 'accent-muted-light', 'accent-text-light', 'accent-text-muted-light']) expect(document.body.textContent).toContain(ruleName('volt', id))
        await vi.waitFor(() => expect(dialogButton('Δημοσίευση τώρα').disabled).toBe(false))
        dialogButton('Δημοσίευση τώρα').click()
        await vi.waitFor(() => expect(api.callsTo(PUBLISH_URL)).toHaveLength(1))
        expect(api.callsTo(PUBLISH_URL)[0]!.options).toMatchObject({ body: { documents: [BUILDER_THEME_DOCUMENT] } })
      })

      it('says nothing of the theme\'s contrast while the theme is not picked', async () => {
        setTenant({ schemaName: 'demo' })
        const pale = themeDefaultsFor('volt')
        pale.colors.light.accent = '#ffff00'
        routes(pale)
        const wrapper = await open()

        await openPublish(wrapper)
        const boxes = document.querySelectorAll<HTMLElement>('[role="dialog"] [role="checkbox"]')
        boxes[boxes.length - 1]!.click()
        await flushPromises()

        expect(document.body.textContent).not.toContain(publishTexts.t('themeWarnings.description'))
      })

      // The pale accent fails on the page and on the muted ground: the second
      // warning's Show leads to the second rule, not the first.
      it('leads from each warning to its own rule in the theme panel', async () => {
        setTenant({ schemaName: 'demo' })
        const pale = themeDefaultsFor('volt')
        pale.colors.light.accent = '#ffff00'
        routes(pale)
        const wrapper = await openInPage()

        await openPublish(wrapper)
        const shows = () => [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] li button')]
        await vi.waitFor(() => expect(shows()).toHaveLength(4))
        shows()[1]!.click()

        await navigated(() => expect(useRoute().query.panel).toBe('theme'))
        await vi.waitFor(() => expect(document.activeElement?.id).toBe('theme-rule-accent-muted-light'))
      })

      // The accent on the muted ground (the newsletter band's heading): an
      // accent that clears 3:1 on the page and not there, as in
      // `documentRoots.spec.ts`. The warning counts and names that rule
      // (with the small-text rules it also misses), and
      // leads to it.
      it.each([
        ['webside', null, 'dark', '#606060', ['accent-muted-dark', 'accent-text-muted-dark']],
        ['demo', 'volt', 'light', '#949494', ['accent-muted-light', 'accent-text-light', 'accent-text-muted-light']],
      ] as const)('names the muted-ground accent rule on %s', async (schemaName, design, scheme, accent, rules) => {
        const rule = rules[0]
        const name = ruleName(design, rule)
        setTenant({ schemaName })
        const theme = themeDefaultsFor(design)
        theme.colors[scheme].accent = accent
        routes(theme)
        const wrapper = await openInPage()

        await openPublish(wrapper)
        const warning = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"] [data-slot="root"]')].find(alert => alert.querySelector('[data-slot="title"]')?.textContent === warningTitle(rules.length))
        await vi.waitFor(() => expect(warning()).toBeDefined())
        expect([...warning()!.querySelectorAll('li')].map(row => row.querySelector('span')?.textContent)).toEqual(rules.map(id => ruleName(design, id)))
        warning()!.querySelector<HTMLButtonElement>('li button')!.click()

        await vi.waitFor(() => expect(document.activeElement?.id).toBe(`theme-rule-${rule}`))
        expect(document.getElementById(`theme-rule-${rule}`)?.textContent).toContain(name)
      })
    })

    it('offers STAFF no way to publish', async () => {
      const wrapper = await open(HERO, { ...session, staff: { ...session.staff, role: 'staff' } })

      expect(wrapper.findAll('button').some(item => item.text() === 'Δημοσίευση')).toBe(false)
    })
  })

  describe('in another language of the store', () => {
    const HERO_EN = '/_builder?locale=en&node=template:home/hero'

    beforeEach(() => {
      setTenant({ defaultLocale: 'el', availableLocales: ['el', 'en'] })
    })
    afterEach(() => {
      setTenant()
    })

    /** The control a field's label names. */
    const field = (wrapper: Awaited<ReturnType<typeof open>>, label: string) => {
      const named = wrapper.findAll('label').find(item => item.text().trim() === label)!
      return { control: wrapper.get(`[id="${named.attributes('for')}"]`), row: named.element.closest('[data-slot="root"]')! }
    }

    it('writes a translation of a translatable setting, with the draft text as its placeholder until then', async () => {
      const wrapper = await open(HERO_EN)
      const heading = field(wrapper, 'Επικεφαλίδα')

      expect((heading.control.element as HTMLInputElement).value).toBe('')
      expect(heading.control.attributes('placeholder')).toBe('Ενέργεια για όλη τη μέρα')
      expect(heading.row.textContent).toContain('Χωρίς μετάφραση')
      expect(wrapper.text()).toContain('Μετάφραση: English')

      await heading.control.setValue('Energy all day')
      await saveNow()

      const { draft, i18n } = api.callsTo(DRAFT_URL)[0]!.options.body
      expect(draft.sections.hero.settings.heading).toBe('Ενέργεια για όλη τη μέρα')
      expect(i18n).toEqual({ en: { hero: { '/heading': 'Energy all day' } } })
      expect(field(wrapper, 'Επικεφαλίδα').row.textContent).not.toContain('Χωρίς μετάφραση')
    })

    it('shows a setting that is the same in every language, and changes nothing of it', async () => {
      const wrapper = await open('/_builder?locale=en&node=template:home/news')
      const surface = wrapper.findAll('label').find(item => item.text().trim() === 'Φόντο')!.element.closest('[data-slot="root"]')!

      expect(surface.textContent).toContain('Ίδιο σε κάθε γλώσσα')
      const radios = [...surface.querySelectorAll('[role="radio"]')]
      expect(radios).toHaveLength(2)
      expect(radios.every(radio => radio.hasAttribute('disabled') || radio.getAttribute('data-disabled') === '')).toBe(true)
    })

    it('draws the preview in the language being edited', async () => {
      const wrapper = await open(HERO_EN)

      expect(wrapper.get('iframe').attributes('src')).toBe('/en?builder-canvas')
    })

    it('says how many settings of the page still need translating into each language', async () => {
      const wrapper = await open(HERO_EN)

      await wrapper.get('[aria-label="Γλώσσα επεξεργασίας"]').trigger('keydown', { key: 'Enter' })
      await flushPromises()

      // The hero's heading, and its stat's value and label.
      const english = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent?.includes('English'))!
      expect(english.textContent).toContain('3 χωρίς μετάφραση')
    })

    it('offers no language of its own to a store that serves one', async () => {
      setTenant()
      const wrapper = await open(HERO_EN)

      expect(wrapper.find('[aria-label="Γλώσσα επεξεργασίας"]').exists()).toBe(false)
      expect((field(wrapper, 'Επικεφαλίδα').control.element as HTMLInputElement).value).toBe('Ενέργεια για όλη τη μέρα')
    })
  })

  describe('the settings of the selected section', () => {
    /** Types into the open record picker, past its delay. */
    async function searchRecords(term: string) {
      const input = document.querySelector<HTMLInputElement>('input[placeholder="Αναζήτηση με όνομα ή διεύθυνση"]')!
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      input.value = term
      input.dispatchEvent(new Event('input'))
      await vi.advanceTimersByTimeAsync(BUILDER_LINK_SEARCH_DELAY_MS)
      vi.useRealTimers()
      await flushPromises()
    }

    /** The control a field's label names, as a screen reader finds it. */
    const control = (wrapper: Awaited<ReturnType<typeof open>>, label: string) => {
      const named = wrapper.findAll('label').find(item => item.text().trim() === label)
      return wrapper.get(`[id="${named!.attributes('for')}"]`)
    }

    /** One choice of a segmented setting, by its name. */
    /** The option `name` of the choice that also offers `beside`: "Default" is every optional choice's first. */
    const option = (wrapper: Awaited<ReturnType<typeof open>>, name: string, beside?: string) =>
      wrapper.findAll('[data-slot="item"]')
        .find(item => item.text().trim() === name && (beside === undefined || item.element.parentElement?.textContent?.includes(beside)))!
        .get('[role="radio"]')

    it('asks for a section when nothing is selected', async () => {
      const wrapper = await open()

      expect(wrapper.text()).toContain('Δεν έχει επιλεγεί ενότητα')
    })

    it('shows the selected section\'s settings with what they hold', async () => {
      const wrapper = await open(HERO)

      expect(wrapper.get('#builder-inspector-title').text()).toBe('Ενέργεια για όλη τη μέρα')
      expect((control(wrapper, 'Επικεφαλίδα').element as HTMLInputElement).value).toBe('Ενέργεια για όλη τη μέρα')
      expect(wrapper.text()).toContain('Σκίαση εικόνας')
    })

    it('changes a setting as it is typed, and saves it', async () => {
      const wrapper = await open(HERO)

      await control(wrapper, 'Επικεφαλίδα').setValue('Καλημέρα')
      await saveNow()

      expect(pageRows(wrapper)[0]).toBe('Καλημέρα, Κεντρικό banner')
      expect(api.callsTo(DRAFT_URL)[0]!.options.body.draft.sections.hero.settings.heading).toBe('Καλημέρα')
    })

    it('adds a category to the rule of a rail of products by its name, and saves its id', async () => {
      const wrapper = await open('/_builder?node=template:home/grid')

      const picker = wrapper.get('[aria-label="Προσθήκη: Κατηγορίες"]')
      await picker.trigger('click')
      await flushPromises()
      await searchRecords('καλ')
      expect(api.callsTo('/api/builder/link-search')[0]!.options.query).toEqual({ q: 'καλ', kinds: 'category' })
      ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(node => node.textContent?.includes('Καλώδια'))!.click()
      await flushPromises()
      await saveNow()

      expect(api.callsTo(DRAFT_URL)[0]!.options.body.draft.sections.grid.settings.products).toEqual({ mode: 'filter', categories: [7], ordering: 'newest', limit: 8 })
      await vi.waitFor(() => expect(wrapper.text()).toContain('Καλώδια'))
    })

    it('points a link at a record picked by its name, and saves it as the record', async () => {
      const wrapper = await open('/_builder?node=template:home/grid-seeAllButton')

      await wrapper.get('[aria-label="Πού οδηγεί: Σύνδεσμος"]').trigger('keydown', { key: 'Enter' })
      await flushPromises()
      ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(node => node.textContent?.includes('Προϊόν, κατηγορία'))!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await flushPromises()
      await wrapper.get('[aria-label="Εγγραφή: Σύνδεσμος"]').trigger('click')
      await flushPromises()
      await searchRecords('καλ')
      expect(api.callsTo('/api/builder/link-search')[0]!.options.query).toEqual({ q: 'καλ', kinds: 'product,category,blogCategory,blogPost,page,contentPage' })
      ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(node => node.textContent?.includes('Καλώδια'))!.click()
      await flushPromises()
      await saveNow()

      expect(api.callsTo(DRAFT_URL)[0]!.options.body.draft.sections.grid.blocks['grid-seeAllButton'].settings.to).toEqual({ ref: { kind: 'category', id: 7 } })
    })

    it('sets a choice, and leaves it to the section again', async () => {
      const wrapper = await open(HERO)
      const settings = () => useBuilderEditorStore().opened['template:home']!.copy.draft.sections.hero!.settings

      await option(wrapper, 'Αριστερά').trigger('click')
      expect(settings()).toMatchObject({ align: 'left' })

      await option(wrapper, 'Προεπιλογή', 'Αριστερά').trigger('click')
      expect(settings()).not.toHaveProperty('align')
    })

    it('says what is wrong with a setting as it is typed', async () => {
      const wrapper = await open(HERO)

      await control(wrapper, 'Επικεφαλίδα').setValue('α'.repeat(201))

      expect(wrapper.text()).toContain('Είναι πολύ μεγάλο.')
    })

    it('shows the store\'s refusal of a save on the setting it names', async () => {
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        '/api/builder/presence': NOBODY_ELSE,
        [documentUrl('template:home')]: HOME,
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [DRAFT_URL]: failWith(400, makeBuilderDocumentInvalidError([
          makeBuilderProblem({ document: null, path: '/sections/hero/settings/heading', code: 'invalid_settings', message: 'Δεν επιτρέπεται εδώ.', params: null }),
        ])),
      })
      const wrapper = await open(HERO)

      await control(wrapper, 'Επικεφαλίδα').setValue('Καλημέρα')
      await saveNow()

      expect(control(wrapper, 'Επικεφαλίδα').attributes('aria-invalid')).toBe('true')
      expect(wrapper.text()).toContain('Δεν επιτρέπεται εδώ.')
    })

    it('shows STAFF the settings, but lets them change none', async () => {
      const wrapper = await open(HERO, { ...session, staff: { ...session.staff, role: 'staff' } })

      expect(control(wrapper, 'Επικεφαλίδα').attributes('disabled')).toBeDefined()
    })
  })

  describe('when someone else saved in between', () => {
    const conflict = { code: 'revision_conflict', detail: 'x', currentRevision: 6, updatedBy: { id: 9, name: 'Nikos' }, updatedAt: '2026-11-02T11:00:00+02:00', agent: null }
    const THEIRS = { ...HOME, draftRevision: 6, draft: { sections: { other: { type: 'products_grid@3', settings: { heading: 'Νέες αφίξεις' } } }, order: ['other'] } }

    async function conflicted() {
      const wrapper = await open(HERO)
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': LIST,
        '/api/builder/presence': NOBODY_ELSE,
        [documentUrl('template:home')]: THEIRS,
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [DRAFT_URL]: failWith(409, conflict),
      })
      await button(wrapper, 'Μετακίνηση κάτω').trigger('click')
      await saveNow()
      await vi.waitFor(() => expect(document.body.textContent).toContain(componentTexts(conflictSource, 'ConflictDialog.vue').t('title', { name: 'Nikos', document: labels.templates.home })))
      return wrapper
    }

    it('asks which version to keep, and says where they differ', async () => {
      await conflicted()

      await vi.waitFor(() => expect(document.body.textContent).toContain('Οι δύο εκδοχές διαφέρουν σε:'))
      expect(document.body.textContent).toContain('Νέες αφίξεις')
    })

    it('keeps mine by saving it over theirs', async () => {
      await conflicted()
      api.routes({ ...BRAND_GUIDE_ROUTE, [DRAFT_URL]: () => ({ ...HOME, draftRevision: 7 }) })

      clickInDocument('Διατήρηση της δικής μου')
      await flushPromises()

      expect(api.callsTo(DRAFT_URL).at(-1)!.options.headers).toEqual({ 'If-Match': '6' })
      await vi.waitFor(() => expect(useBuilderAutosaveStore().stateOf('template:home')).toBe('saved'))
    })

    it('loads theirs in place of mine', async () => {
      const wrapper = await conflicted()
      await vi.waitFor(() => expect(document.body.textContent).toContain('Οι δύο εκδοχές διαφέρουν σε:'))

      clickInDocument('Φόρτωση της αποθηκευμένης')
      await flushPromises()

      expect(pageRows(wrapper)).toEqual(['Νέες αφίξεις, Πλέγμα προϊόντων'])
      expect(useBuilderAutosaveStore().stateOf('template:home')).toBe('saved')
    })
  })

  describe('changes an earlier session could not save', () => {
    const KEPT_KEY = () => `builder-recovery:${useRequestURL().host}:template:home`
    const kept = (revision: number) => ({
      revision,
      copy: { draft: { sections: { hero: HOME.draft.sections.hero }, order: ['hero'] }, i18n: {} },
      keptAt: '2026-11-02T09:00:00.000Z',
    })

    beforeEach(() => {
      localStorage.clear()
    })

    it('are offered back, and restoring them makes them a change that is saved', async () => {
      localStorage.setItem(KEPT_KEY(), JSON.stringify(kept(2)))
      const wrapper = await open()

      expect(wrapper.text()).toContain('Υπάρχουν αλλαγές που δεν αποθηκεύτηκαν')
      expect(wrapper.text()).not.toContain('Η σελίδα άλλαξε από τότε')
      await wrapper.findAll('button').find(item => item.text() === 'Επαναφορά')!.trigger('click')
      await saveNow()

      expect(pageRows(wrapper)).toEqual(['Ενέργεια για όλη τη μέρα, Κεντρικό banner'])
      expect(api.callsTo(DRAFT_URL)).toHaveLength(1)
      expect(wrapper.text()).not.toContain('Υπάρχουν αλλαγές που δεν αποθηκεύτηκαν')
    })

    it('warn when the page changed after they were kept, and can be discarded', async () => {
      localStorage.setItem(KEPT_KEY(), JSON.stringify(kept(1)))
      const wrapper = await open()

      expect(wrapper.text()).toContain('Η σελίδα άλλαξε από τότε')
      await wrapper.findAll('button').find(item => item.text() === 'Απόρριψη')!.trigger('click')

      expect(wrapper.text()).not.toContain('Υπάρχουν αλλαγές που δεν αποθηκεύτηκαν')
      expect(localStorage.getItem(KEPT_KEY())).toBeNull()
    })
  })

  describe('the store theme', () => {
    const THEME_URL = documentUrl(BUILDER_THEME_DOCUMENT)
    const THEME_DRAFT_URL = `${THEME_URL}/draft`
    const themeDocument = (settings: ThemeSettings) => detail(BUILDER_THEME_DOCUMENT, 'theme', { settings, sections: {}, order: [] })

    function routes(settings: ThemeSettings, extra: Record<string, unknown> = {}) {
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': [...LIST, row(BUILDER_THEME_DOCUMENT, 'theme')],
        '/api/builder/presence': NOBODY_ELSE,
        [documentUrl('template:home')]: HOME,
        [documentUrl('group:header')]: HEADER,
        [documentUrl('group:footer')]: FOOTER,
        [THEME_URL]: themeDocument(settings),
        [THEME_DRAFT_URL]: (_url: string, options: { body: { draft: unknown, i18n: unknown } }) => ({ ...themeDocument(settings), draftRevision: 3, draft: options.body.draft, i18n: options.body.i18n }),
        ...extra,
      })
    }

    type Wrapper = Awaited<ReturnType<typeof open>>

    /** The text input of a theme colour, by its label. */
    function colourInput(wrapper: Wrapper, label: string) {
      const field = wrapper.findAll('label').find(element => element.text().trim() === label)!
      return wrapper.get<HTMLInputElement>(`#${CSS.escape(field.attributes('for')!)}`)
    }

    const savedTheme = () => api.callsTo(THEME_DRAFT_URL).at(-1)!.options.body.draft.settings as ThemeSettings
    const button = (wrapper: Wrapper, name: string) => wrapper.findAll('button').find(element => element.text().trim() === name)

    it('is opened with the page and offered under the outline, its panel in place of the selection', async () => {
      setTenant({ schemaName: 'webside' })
      routes(themeDefaultsFor(null))
      const wrapper = await open()

      expect(api.callsTo(THEME_URL)).toHaveLength(1)
      await wrapper.findAll('button').find(item => item.text() === 'Θέμα: χρώματα, γωνίες, γραμματοσειρές')!.trigger('click')
      await navigated(() => expect(useRoute().query.panel).toBe('theme'))
      await flushPromises()

      expect(wrapper.text()).toContain('Θέμα του καταστήματος')
      expect(wrapper.text()).toContain('Κείμενα, φόντα και περιγράμματα.')
    })

    it('makes the scale of a primary colour picked on webside, and the button colour that follows it, then saves the theme', async () => {
      setTenant({ schemaName: 'webside' })
      routes(themeDefaultsFor(null))
      const wrapper = await open('/_builder?panel=theme')

      await colourInput(wrapper, 'Κύριο χρώμα').setValue('#16a34a')
      await saveNow()

      const scale = themeScaleFrom('#16a34a')
      expect(savedTheme().colors.light.primary).toEqual({ source: '#16a34a', scale })
      expect(savedTheme().colors.light.action).toBe(scale['500'])
      expect(savedTheme().colors.dark).toEqual(themeDefaultsFor(null).colors.dark)
    })

    it('keeps Volt\'s button ink when a primary colour is picked, until the button colour is linked to it', async () => {
      setTenant({ schemaName: 'demo' })
      routes(themeDefaultsFor('volt'))
      const wrapper = await open('/_builder?panel=theme')

      await colourInput(wrapper, 'Κύριο χρώμα').setValue('#16a34a')
      await flushPromises()
      expect(colourInput(wrapper, 'Χρώμα κουμπιών').element.value).toBe('#17171a')

      await wrapper.get('[role="switch"]').trigger('click')
      await flushPromises()
      expect(colourInput(wrapper, 'Χρώμα κουμπιών').element.value).toBe(themeScaleFrom('#16a34a')['900'])
    })

    it('says which contrast fails, whether it blocks publishing, and fixes it just enough', async () => {
      setTenant({ schemaName: 'webside' })
      const pale = themeDefaultsFor(null)
      pale.colors.light.neutral.scale['700'] = '#b9a8e6'
      routes(pale)
      const wrapper = await open('/_builder?panel=theme')

      expect(wrapper.text()).toContain('Εμποδίζει τη δημοσίευση')
      await button(wrapper, 'Διόρθωση')!.trigger('click')
      await saveNow()

      expect(wrapper.text()).not.toContain('Εμποδίζει τη δημοσίευση')
      expect(evaluateContrastRules(savedTheme(), themeContrastRulesFor(null)).filter(({ rule, pass }) => rule.severity === 'error' && !pass)).toEqual([])
    })

    it('leaves the grounds of the bands to the design until the store takes one over, names a pair it breaks, and gives it back', async () => {
      setTenant({ schemaName: 'demo' })
      routes(themeDefaultsFor('volt'))
      const wrapper = await open('/_builder?panel=theme')
      const panel = componentTexts(themePanelSource, 'ThemePanel.vue')
      const name = panel.t('colour.ground')
      const own = () => wrapper.get(`[role="switch"][aria-label="${name}: ${panel.t('designOwn')}"]`)
      const rule = () => wrapper.get('#theme-rule-ground-text-light')

      // The design's own is shown, and is no choice yet.
      expect([own().attributes('aria-checked'), colourInput(wrapper, name).element.value, colourInput(wrapper, name).element.disabled]).toEqual(['true', '#f7f7f5', true])

      await own().trigger('click')
      await colourInput(wrapper, name).setValue('#6b5f4a')
      await saveNow()
      expect(savedTheme().colors.light).toEqual({ ...themeDefaultsFor('volt').colors.light, ground: '#6b5f4a' })
      expect(savedTheme().colors.dark).toEqual(themeDefaultsFor('volt').colors.dark)
      expect(rule().text()).toContain(panel.t('contrast.blocks'))

      await rule().get('button').trigger('click')
      expect(rule().text()).toContain(panel.t('contrast.pass'))

      await own().trigger('click')
      await saveNow()
      expect(savedTheme()).toEqual(themeDefaultsFor('volt'))
      expect(own().attributes('aria-checked')).toBe('true')
    })

    // The names and what each Fix does come from the catalogue
    // (`themeContrastRulesFor`), the one source Django names a refused
    // publish with: an accent fine for buttons and too faint as small text.
    it('names a failing rule by the catalogue\'s name and says what its Fix changes', async () => {
      setTenant({ schemaName: 'webside' })
      const theme = themeDefaultsFor(null)
      theme.colors.light.accent = '#808080'
      routes(theme)
      const wrapper = await open('/_builder?panel=theme')
      const rule = themeContrastRulesFor(null).find(({ id }) => id === 'accent-text-light')!

      const row = wrapper.get('#theme-rule-accent-text-light')
      expect(row.text()).toContain(rule.label.el)
      expect(row.text()).toContain('Χαμηλή')
      // The tooltip opens after reka-ui's delay (TooltipProvider's
      // delayDuration, 700 ms); waiting for it in real time raced a busy CI.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        await row.get('button').trigger('pointermove', { pointerType: 'mouse' })
        await vi.advanceTimersByTimeAsync(700)
      }
      finally {
        vi.useRealTimers()
      }
      await flushPromises()

      expect(document.body.textContent).toContain(rule.fix.el)
      await row.get('button').trigger('click')
      await saveNow()
      expect(evaluateContrastRules(savedTheme(), [rule])[0]!.pass).toBe(true)
    })

    it('copies the light colours into the dark scheme, as one step that is undone', async () => {
      const theme = themeDefaultsFor('volt')
      routes(theme)
      const wrapper = await open('/_builder?panel=theme')

      await wrapper.findAll('[role="tab"]').find(tab => tab.text() === 'Σκούρο')!.trigger('mousedown')
      await flushPromises()
      await button(wrapper, 'Ίδια χρώματα με το ανοιχτό')!.trigger('click')
      await flushPromises()
      expect(useBuilderEditorStore().theme!.copy.draft.settings).toMatchObject({ colors: { dark: theme.colors.light } })

      useBuilderEditorStore().undo()
      expect(useBuilderEditorStore().theme!.copy.draft.settings).toMatchObject({ colors: { dark: theme.colors.dark } })
    })

    it('shows STAFF the theme, but lets them change none of it', async () => {
      routes(themeDefaultsFor('volt'))
      const wrapper = await open('/_builder?panel=theme', { ...session, staff: { ...session.staff, role: 'staff' } })

      expect(colourInput(wrapper, 'Κύριο χρώμα').element.disabled).toBe(true)
      expect(wrapper.get<HTMLButtonElement>('[role="switch"]').element.disabled).toBe(true)
    })

    // Two people changing the theme: it is saved against the revision it
    // was read at, like a page, so the second save is refused and that
    // person is asked which theme to keep, the theme named.
    it('asks which theme to keep when someone else saved it in between, and loads theirs', async () => {
      setTenant({ schemaName: 'webside' })
      routes(themeDefaultsFor(null))
      const wrapper = await open('/_builder?panel=theme')
      const theirs = themeDefaultsFor(null)
      theirs.colors.light.primary = { source: '#7c3aed', scale: themeScaleFrom('#7c3aed') }
      api.routes({
        ...BRAND_GUIDE_ROUTE,
        '/api/builder/documents': [...LIST, row(BUILDER_THEME_DOCUMENT, 'theme')],
        '/api/builder/presence': NOBODY_ELSE,
        [THEME_URL]: { ...themeDocument(theirs), draftRevision: 6 },
        [THEME_DRAFT_URL]: failWith(409, { code: 'revision_conflict', detail: 'x', currentRevision: 6, updatedBy: { id: 9, name: 'Nikos' }, updatedAt: '2026-11-02T11:00:00+02:00', agent: null }),
      })

      await colourInput(wrapper, 'Κύριο χρώμα').setValue('#16a34a')
      await saveNow()

      expect(api.callsTo(THEME_DRAFT_URL).at(-1)!.options.headers).toEqual({ 'If-Match': '2' })
      await vi.waitFor(() => expect(document.body.textContent).toContain(componentTexts(conflictSource, 'ConflictDialog.vue').t('title', { name: 'Nikos', document: labels.documents.theme })))
      const loadTheirs = () => [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(item => item.textContent?.trim() === 'Φόρτωση της αποθηκευμένης')
      await vi.waitFor(() => expect(loadTheirs()?.disabled).toBe(false))
      loadTheirs()!.click()
      await flushPromises()

      expect(colourInput(wrapper, 'Κύριο χρώμα').element.value).toBe('#7c3aed')
      expect(useBuilderAutosaveStore().stateOf(BUILDER_THEME_DOCUMENT)).toBe('saved')
    })

    // The history dialog switches between the documents the page is edited
    // with (#472): the page, its section groups and the theme, so an earlier
    // look can be found, previewed, put back as the draft and published.
    describe('in the version history', () => {
      const historyTexts = componentTexts(historySource, 'VersionHistory.vue')
      const previewTexts = componentTexts(previewSource, 'VersionPreview.vue')
      const publishTexts = componentTexts(publishSource, 'Publish.vue')
      const THEME_LABEL = labels.documents.theme
      const VERSIONS = (key: string) => `${documentUrl(key)}/versions`
      const THEME_VERSIONS = VERSIONS(BUILDER_THEME_DOCUMENT)
      const MARIA = { id: 7, name: 'Maria Papadopoulou' }
      const version = (number: number, createdBy: typeof MARIA | null = null) => ({ id: number, number, kind: 'publish', note: '', createdAt: '2026-11-02T10:00:00+02:00', createdBy, sizeBytes: 10, blockTypes: [], catalogueHash: 'h', restoredFrom: null })
      const listOf = (...results: ReturnType<typeof version>[]) => ({ count: results.length, totalPages: 1, results })
      const FIRST = historyTexts.t('kind.publish', { number: 1 })
      const EMPTY_HEADER = { sections: {}, order: [] }

      /** The theme `current`, published as version 2 by Maria after version 1, `earlier`, which is read and restored. */
      function historyRoutes(current: ThemeSettings, earlier: ThemeSettings, extra: Record<string, unknown> = {}) {
        routes(current, {
          [THEME_URL]: { ...themeDocument(current), publishedVersion: 2 },
          [VERSIONS('template:home')]: listOf(version(1)),
          [VERSIONS('group:header')]: listOf(version(1)),
          [`${VERSIONS('group:header')}/1`]: { ...version(1), data: EMPTY_HEADER, i18n: {}, refs: {} },
          [THEME_VERSIONS]: listOf(version(2, MARIA), version(1)),
          [`${THEME_VERSIONS}/1`]: { ...version(1), data: { settings: earlier, sections: {}, order: [] }, i18n: {}, refs: {} },
          [`${THEME_VERSIONS}/1/restore`]: { ...themeDocument(earlier), draftRevision: 3, publishedVersion: 2, hasUnpublishedChanges: true },
          ...extra,
        })
      }

      /** An earlier look: another primary colour. */
      function earlierThan(design: StorefrontDesign | null) {
        const earlier = themeDefaultsFor(design)
        earlier.colors.light.primary = { source: '#7c3aed', scale: themeScaleFrom('#7c3aed') }
        return earlier
      }

      const dialogButton = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(item => item.textContent?.trim() === name)
      const labelled = (label: string) => document.querySelector<HTMLButtonElement>(`[role="dialog"] button[aria-label="${label}"]`)
      const enter = (element: Element) => element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')]

      async function openHistory(wrapper: Wrapper) {
        await wrapper.get(`button[aria-label="${labels.windows.history}"]`).trigger('click')
        await vi.waitFor(() => expect(api.callsTo(VERSIONS('template:home'))).toHaveLength(1))
        await flushPromises()
      }

      /** Opens the document switch, answering what it offers, and shows the history of `label`. */
      async function showHistoryOf(label: string) {
        enter(document.querySelector(`[aria-label="${historyTexts.t('subject')}"]`)!)
        await flushPromises()
        const offered = options().map(option => option.textContent?.trim())
        enter(options().find(option => option.textContent?.trim() === label)!)
        await flushPromises()
        return offered
      }

      /** A canvas's window, as a message port: what the editor sends it, and a way to answer as it. */
      function stubCanvas(frame: Element) {
        const port = new MessageChannel().port1
        const sent = vi.fn<MessagePort['postMessage']>()
        vi.spyOn(port, 'postMessage').mockImplementation(sent)
        Object.defineProperty(frame, 'contentWindow', { value: port, configurable: true })
        return {
          ready: () => window.dispatchEvent(new MessageEvent('message', { data: { channel: BUILDER_CANVAS_CHANNEL, type: 'ready' }, source: port, origin: window.location.origin })),
          commands: (type: string) => sent.mock.calls.map(([command]) => command).filter(command => command.type === type),
        }
      }

      it('offers the page, its section groups and the theme, and lists the theme\'s releases with who and when', async () => {
        setTenant({ schemaName: 'webside' })
        historyRoutes(themeDefaultsFor(null), earlierThan(null))
        const wrapper = await open()

        await openHistory(wrapper)
        expect(await showHistoryOf(THEME_LABEL)).toEqual(['Αρχική σελίδα', labels.groups.header, labels.groups.mobile, labels.groups.footer, THEME_LABEL])
        await vi.waitFor(() => expect(api.callsTo(THEME_VERSIONS)).toHaveLength(1))
        await flushPromises()

        const panel = document.querySelector('[role="dialog"]')!.textContent
        expect(panel).toContain(historyTexts.t('description', { document: THEME_LABEL }))
        expect(panel).toContain(`${historyTexts.t('kind.publish', { number: 2 })} ${historyTexts.t('live')}`)
        expect(panel).toContain(historyTexts.t('by', { name: MARIA.name }))
        expect(panel).toContain(FIRST)
      })

      it.each([
        ['webside', null],
        ['demo', 'volt'],
      ] as const)('on %s, previews an earlier theme on the page being edited, leaving the draft as it is', async (schemaName, design) => {
        setTenant({ schemaName })
        const earlier = earlierThan(design)
        historyRoutes(themeDefaultsFor(design), earlier)
        const wrapper = await open()

        await openHistory(wrapper)
        await showHistoryOf(THEME_LABEL)
        await vi.waitFor(() => expect(labelled(historyTexts.t('previewOf', { title: FIRST })), 'the preview button').not.toBeNull())
        labelled(historyTexts.t('previewOf', { title: FIRST }))!.click()
        const previewFrame = () => [...document.querySelectorAll('iframe')].find(frame => !wrapper.element.contains(frame))
        await vi.waitFor(() => expect(previewFrame()).toBeDefined())
        const canvas = stubCanvas(previewFrame()!)
        canvas.ready()

        expect(previewFrame()!.getAttribute('src')).toBe('/?builder-canvas')
        expect(canvas.commands('theme').at(-1).settings).toEqual(earlier)
        expect(Object.keys(canvas.commands('documents').at(-1).documents)).toEqual(['template:home', 'group:header', 'group:mobile', 'group:footer'])
        expect(useBuilderEditorStore().theme!.copy.draft.settings).toEqual(themeDefaultsFor(design))
      })

      it('previews an earlier header around the page being edited', async () => {
        setTenant({ schemaName: 'webside' })
        historyRoutes(themeDefaultsFor(null), earlierThan(null))
        const wrapper = await open()

        await openHistory(wrapper)
        await showHistoryOf(labels.groups.header)
        await vi.waitFor(() => expect(labelled(historyTexts.t('previewOf', { title: FIRST }))).not.toBeNull())
        labelled(historyTexts.t('previewOf', { title: FIRST }))!.click()
        const previewFrame = () => [...document.querySelectorAll('iframe')].find(frame => !wrapper.element.contains(frame))
        await vi.waitFor(() => expect(previewFrame()).toBeDefined())
        const canvas = stubCanvas(previewFrame()!)
        canvas.ready()

        const { documents } = canvas.commands('documents').at(-1)
        expect(documents['group:header'].draft).toEqual(EMPTY_HEADER)
        // The page as the editor holds it, around the header looked at.
        expect(documents['template:home'].draft).toEqual(useBuilderEditorStore().opened['template:home']!.copy.draft)
      })

      // Restored, the earlier theme is the draft: the panel edits it, the
      // canvas draws it, and it is published like any theme change, its
      // contrast rules (the design's) checked on the way.
      it.each([
        ['webside', null, 'dark', '#606060', 'accent-muted-dark'],
        ['demo', 'volt', 'light', '#949494', 'accent-muted-light'],
      ] as const)('on %s, restores an earlier theme as the draft the panel and the preview show, and publishes it with its contrast rules', async (schemaName, design, scheme, accent, rule) => {
        setTenant({ schemaName })
        const earlier = earlierThan(design)
        earlier.colors[scheme].accent = accent
        historyRoutes(themeDefaultsFor(design), earlier, {
          '/api/builder/publish/check': { ok: true, changed: [BUILDER_THEME_DOCUMENT], problems: [] },
          '/api/builder/schedules': { count: 0, results: [] },
          '/api/builder/publish': { id: 9, number: 7, publishedAt: '2026-11-03T10:00:00+02:00', publishedBy: null, note: '', rolledBackFrom: null, versions: {}, documents: [{ key: BUILDER_THEME_DOCUMENT, versionNumber: 3, changed: true }] },
        })
        const wrapper = await open('/_builder?panel=theme')
        const canvas = stubCanvas(wrapper.get('iframe').element)
        canvas.ready()

        await openHistory(wrapper)
        await showHistoryOf(THEME_LABEL)
        await vi.waitFor(() => expect(labelled(historyTexts.t('restore.of', { title: FIRST }))).not.toBeNull())
        labelled(historyTexts.t('restore.of', { title: FIRST }))!.click()
        await flushPromises()
        dialogButton(historyTexts.t('restore.confirm'))!.click()
        await vi.waitFor(() => expect(api.callsTo(`${THEME_VERSIONS}/1/restore`)).toHaveLength(1))
        await flushPromises()

        expect(api.callsTo(`${THEME_VERSIONS}/1/restore`)[0]!.options.headers).toEqual({ 'If-Match': '2' })
        // The theme had nothing unpublished: no version is kept of it first.
        expect(api.callsTo(`${documentUrl(BUILDER_THEME_DOCUMENT)}/checkpoint`)).toHaveLength(0)
        expect(colourInput(wrapper, 'Κύριο χρώμα').element.value).toBe('#7c3aed')
        expect(canvas.commands('theme').at(-1).settings).toEqual(earlier)
        expect(useBuilderAutosaveStore().stateOf(BUILDER_THEME_DOCUMENT)).toBe('saved')

        await wrapper.findAll('button').find(item => item.text() === 'Δημοσίευση')!.trigger('click')
        await flushPromises()
        // As many warnings as the design's rules find in the restored theme.
        const warnings = evaluateContrastRules(earlier, themeContrastRulesFor(design)).filter(({ rule: checked, pass }) => checked.severity === 'warning' && !pass)
        expect(warnings.map(({ rule: checked }) => checked.id)).toContain(rule)
        await vi.waitFor(() => expect(document.body.textContent).toContain(publishTexts.t('themeWarnings.title', { count: warnings.length }, warnings.length)))
        expect(document.body.textContent).toContain(themeContrastRulesFor(design).find(({ id }) => id === rule)!.label.el)
        await vi.waitFor(() => expect(dialogButton('Δημοσίευση τώρα')?.disabled).toBe(false))
        dialogButton('Δημοσίευση τώρα')!.click()
        await vi.waitFor(() => expect(api.callsTo('/api/builder/publish')).toHaveLength(1))

        expect(api.callsTo('/api/builder/publish')[0]!.options).toMatchObject({ method: 'POST', body: { documents: [BUILDER_THEME_DOCUMENT] } })
        // Nothing of the restored theme was left to save before the publish.
        expect(api.callsTo(THEME_DRAFT_URL)).toHaveLength(0)
      })

      // An earlier theme in a shape this build cannot read: it is not put
      // back (Django would take it, the panel and the canvas could not), the
      // toast says why, and the row says it before Restore is tried again.
      it('refuses to restore a theme this build cannot read, and marks its row', async () => {
        setTenant({ schemaName: 'webside' })
        historyRoutes(themeDefaultsFor(null), earlierThan(null), {
          [`${THEME_VERSIONS}/1`]: { ...version(1), data: { settings: { colors: 'old' }, sections: {}, order: [] }, i18n: {}, refs: {} },
        })
        const wrapper = await open('/_builder?panel=theme')

        await openHistory(wrapper)
        await showHistoryOf(THEME_LABEL)
        await vi.waitFor(() => expect(labelled(historyTexts.t('restore.of', { title: FIRST }))).not.toBeNull())
        labelled(historyTexts.t('restore.of', { title: FIRST }))!.click()
        await flushPromises()
        dialogButton(historyTexts.t('restore.confirm'))!.click()
        await vi.waitFor(() => expect(document.body.textContent).toContain(historyTexts.t('restoreFailed.unreadable.title', { document: THEME_LABEL })))

        expect(api.callsTo(`${THEME_VERSIONS}/1/restore`)).toHaveLength(0)
        expect(colourInput(wrapper, 'Κύριο χρώμα').element.value).toBe(themeDefaultsFor(null).colors.light.primary.source)
        expect(document.querySelector('[role="dialog"]')!.textContent).toContain(historyTexts.t('unreadableRow'))
        expect(labelled(historyTexts.t('restore.of', { title: FIRST }))!.disabled).toBe(true)
      })

      // Opening another page (Back included) reopens the editor, which closes
      // the history and a version previewed from it: their Restore can never
      // act on the history of a document other than the one it names.
      it('closes a version previewed when another page is opened, and restores nothing', async () => {
        setTenant({ schemaName: 'webside' })
        historyRoutes(themeDefaultsFor(null), earlierThan(null), {
          [documentUrl('page:summer-sale')]: ABOUT,
          [VERSIONS('page:summer-sale')]: listOf(version(1)),
        })
        const wrapper = await open()

        await openHistory(wrapper)
        await showHistoryOf(THEME_LABEL)
        await vi.waitFor(() => expect(labelled(historyTexts.t('previewOf', { title: FIRST }))).not.toBeNull())
        labelled(historyTexts.t('previewOf', { title: FIRST }))!.click()
        await vi.waitFor(() => expect(dialogButton(previewTexts.t('restore'))).toBeDefined())
        await useRouter().push({ query: { ...useRoute().query, [BUILDER_EDITOR_QUERY.document]: 'page:summer-sale' } })
        await vi.waitFor(() => expect(useBuilderEditorStore().status).toBe('ready'))
        await flushPromises()

        expect(dialogButton(previewTexts.t('restore'))).toBeUndefined()
        expect(api.callsTo(`${THEME_VERSIONS}/1/restore`)).toHaveLength(0)
        expect(api.callsTo(`${VERSIONS('page:summer-sale')}/1/restore`)).toHaveLength(0)
      })

      // The document switch stays usable while a version is read for its
      // preview: the version previewed is restored to its own document,
      // whatever the switch shows by the time Restore is pressed.
      it('restores the version previewed to its own document when the switch moved during its read', async () => {
        setTenant({ schemaName: 'webside' })
        const earlier = earlierThan(null)
        const stored = { ...version(1), data: { settings: earlier, sections: {}, order: [] }, i18n: {}, refs: {} }
        // The preview's read waits until the switch has moved; the restore's own read answers at once.
        let arrive: () => void = () => {}
        let reads = 0
        historyRoutes(themeDefaultsFor(null), earlier, {
          [`${THEME_VERSIONS}/1`]: () => reads++ === 0
            ? new Promise((resolve) => {
                arrive = () => resolve(stored)
              })
            : stored,
        })
        const wrapper = await open()

        await openHistory(wrapper)
        await showHistoryOf(THEME_LABEL)
        await vi.waitFor(() => expect(labelled(historyTexts.t('previewOf', { title: FIRST }))).not.toBeNull())
        labelled(historyTexts.t('previewOf', { title: FIRST }))!.click()
        await flushPromises()
        await showHistoryOf(labels.groups.header)
        await vi.waitFor(() => expect(api.callsTo(VERSIONS('group:header'))).toHaveLength(1))
        arrive()
        await vi.waitFor(() => expect(dialogButton(previewTexts.t('restore'))).toBeDefined())
        dialogButton(previewTexts.t('restore'))!.click()
        await flushPromises()
        dialogButton(historyTexts.t('restore.confirm'))!.click()
        await vi.waitFor(() => expect(api.callsTo(`${THEME_VERSIONS}/1/restore`)).toHaveLength(1))

        expect(api.callsTo(`${VERSIONS('group:header')}/1/restore`)).toHaveLength(0)
      })

      it('lets STAFF read and preview the theme\'s history, with nothing to restore or save', async () => {
        historyRoutes(themeDefaultsFor('volt'), earlierThan('volt'))
        const wrapper = await open('/_builder', { ...session, staff: { ...session.staff, role: 'staff' } })

        await openHistory(wrapper)
        await showHistoryOf(THEME_LABEL)
        await vi.waitFor(() => expect(labelled(historyTexts.t('previewOf', { title: FIRST }))).not.toBeNull())

        expect(labelled(historyTexts.t('restore.of', { title: FIRST }))).toBeNull()
        expect(dialogButton(historyTexts.t('save.open'))).toBeUndefined()
      })
    })
  })
})

/**
 * The open page's own settings (#431): its search-engine copy, and on the
 * home page the heading its body draws in place of the store's name, each
 * written in the language being edited and saved like any other change.
 */
describe('the page\'s own settings', () => {
  const DRAFT_URL = `${documentUrl('template:home')}/draft`
  let saved: { draft: Record<string, unknown>, i18n: Record<string, unknown> } | undefined

  beforeEach(() => {
    saved = undefined
    api.routes({
      ...BRAND_GUIDE_ROUTE,
      '/api/builder/documents': LIST,
      '/api/builder/presence': NOBODY_ELSE,
      [documentUrl('template:home')]: () => saved ? { ...HOME, draftRevision: 3, ...saved } : HOME,
      [documentUrl('group:header')]: HEADER,
      [documentUrl('group:footer')]: FOOTER,
      [documentUrl('page:summer-sale')]: ABOUT,
      [DRAFT_URL]: (_url: string, options: { body: { draft: Record<string, unknown>, i18n: Record<string, unknown> } }) => {
        saved = { draft: options.body.draft, i18n: options.body.i18n }
        return { ...HOME, draftRevision: 3, ...saved }
      },
    })
  })

  afterEach(() => {
    setTenant()
  })

  async function saveNow() {
    useBuilderAutosaveStore().flush()
    await flushPromises()
  }

  /** The text control of the field labelled `label`. */
  const control = (wrapper: Awaited<ReturnType<typeof open>>, label: string) => {
    const field = wrapper.findAll('[data-slot="root"]').find(element => element.find('label').exists() && element.get('label').text().startsWith(label))
    return field!.get<HTMLInputElement | HTMLTextAreaElement>('input, textarea')
  }

  it('is offered under the outline and opens in place of the selection', async () => {
    const wrapper = await open()

    await wrapper.findAll('button').find(item => item.text() === 'Ρυθμίσεις σελίδας: τίτλος και περιγραφή στην αναζήτηση')!.trigger('click')
    await navigated(() => expect(useRoute().query.panel).toBe('page'))
    await flushPromises()

    expect(wrapper.get('#builder-inspector-title').text()).toBe('Ρυθμίσεις σελίδας')
  })

  it('saves the search title and the home page\'s heading in the draft, and shows them after a reload', async () => {
    const wrapper = await open('/_builder?panel=page')

    await control(wrapper, 'Τίτλος για τις μηχανές αναζήτησης').setValue('Webside: τεχνολογία με νόημα')
    await control(wrapper, 'Κύρια επικεφαλίδα (h1)').setValue('Τεχνολογία με νόημα')
    await saveNow()

    expect(saved!.draft.settings).toEqual({ seoTitle: 'Webside: τεχνολογία με νόημα', heading: 'Τεχνολογία με νόημα' })

    wrapper.unmount()
    resetBuilderEditorStores()
    const reloaded = await open('/_builder?panel=page')

    expect(control(reloaded, 'Κύρια επικεφαλίδα (h1)').element.value).toBe('Τεχνολογία με νόημα')
  })

  it('writes English as a translation, with the draft\'s text as its placeholder', async () => {
    setTenant({ defaultLocale: 'el', availableLocales: ['el', 'en'] })
    const wrapper = await open('/_builder?panel=page&locale=en')
    // The draft's heading, written in Greek before English is opened.
    useBuilderEditorStore().change('template:home', setBuilderPageSetting(useBuilderEditorStore().opened['template:home']!.copy, 'heading', 'Τεχνολογία με νόημα'))
    await flushPromises()

    expect(control(wrapper, 'Κύρια επικεφαλίδα (h1)').attributes('placeholder')).toBe('Τεχνολογία με νόημα')
    await control(wrapper, 'Κύρια επικεφαλίδα (h1)').setValue('Technology that makes sense')
    await saveNow()

    expect(saved!.draft.settings).toEqual({ heading: 'Τεχνολογία με νόημα' })
    expect(saved!.i18n).toEqual({ en: { [BUILDER_DOCUMENT_NODE_ID]: { '/heading': 'Technology that makes sense' } } })
  })

  it('offers no heading on a page whose body draws its own title', async () => {
    const wrapper = await open('/_builder?doc=page:summer-sale&panel=page')

    expect(wrapper.text()).toContain('Τίτλος για τις μηχανές αναζήτησης')
    expect(wrapper.text()).not.toContain('Κύρια επικεφαλίδα (h1)')
  })

  it('shows STAFF the settings, but lets them change none', async () => {
    const wrapper = await open('/_builder?panel=page', { ...session, staff: { ...session.staff, role: 'staff' } })

    expect(control(wrapper, 'Τίτλος για τις μηχανές αναζήτησης').element.disabled).toBe(true)
  })
})

describe('the store\'s own pages', () => {
  const newPage = componentTexts(newPageSource, 'NewPage.vue')
  const pageSettings = componentTexts(pageSettingsSource, 'PageSettings.vue')
  const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!
  const dialogButton = (text: string) => [...dialog().querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.trim() === text)!
  /** The store's documents, as every test of the editor has them, with `extra` answered as well. */
  const serve = (extra: Record<string, unknown>, documents = LIST) => api.routes({
    ...BRAND_GUIDE_ROUTE,
    '/api/builder/documents': documents,
    '/api/builder/presence': NOBODY_ELSE,
    [documentUrl('template:home')]: HOME,
    [documentUrl('group:header')]: HEADER,
    [documentUrl('group:footer')]: FOOTER,
    [documentUrl('page:summer-sale')]: ABOUT,
    ...extra,
  })

  /** Opens the new-page dialog and fills it in. */
  async function fill(wrapper: Awaited<ReturnType<typeof open>>, title: string, address: string) {
    await wrapper.get(`button[aria-label="${labels.windows.newPage}"]`).trigger('click')
    await flushPromises()
    const [titleInput, addressInput] = dialog().querySelectorAll<HTMLInputElement>('input')
    titleInput!.value = title
    titleInput!.dispatchEvent(new Event('input'))
    addressInput!.value = address
    addressInput!.dispatchEvent(new Event('input'))
    await flushPromises()
  }

  it('makes a page at the address given, empty with its title, and opens it', async () => {
    const created = detail('page:back-to-school', 'page', { settings: { seoTitle: 'Πίσω στα θρανία' }, sections: {}, order: [] })
    const made = { [`${documentUrl('page:back-to-school')}/draft`]: created, [documentUrl('page:back-to-school')]: created }
    serve(made)
    const wrapper = await open()

    await fill(wrapper, 'Πίσω στα θρανία', 'back-to-school')
    serve(made, [...LIST, row('page:back-to-school', 'page')])
    dialogButton(newPage.t('create')).click()
    await navigated(() => expect(useRoute().query.doc).toBe('page:back-to-school'))

    const [call] = api.callsTo(`${documentUrl('page:back-to-school')}/draft`)
    expect(call!.options).toMatchObject({
      method: 'PUT',
      headers: { 'If-Match': '0' },
      body: { draft: { settings: { seoTitle: 'Πίσω στα θρανία' }, sections: {}, order: [] }, i18n: {} },
    })
  })

  /** Picks a design by its name. */
  const pick = async (name: keyof typeof labels.pageDesigns) => {
    const card = [...dialog().querySelectorAll('label')].find(item => item.textContent?.includes(labels.pageDesigns[name].label))!
    card.querySelector<HTMLElement>('[role="radio"]')!.click()
    await flushPromises()
  }

  it('offers an empty page, chosen, and every design with its schematic', async () => {
    const wrapper = await open()
    await fill(wrapper, 'Η ιστορία μας', 'our-story')

    const cards = [...dialog().querySelectorAll('[role="radiogroup"] label')].map(card => ({
      words: [...card.querySelectorAll('span, p')].map(line => line.textContent!.trim()).filter(Boolean).join(' '),
      chosen: card.querySelector('[role="radio"]')!.getAttribute('aria-checked'),
      drawn: card.querySelectorAll('svg rect').length > 0,
    }))
    expect(cards).toEqual([
      { words: `${newPage.t('start.empty.label')} ${newPage.t('start.empty.description')}`, chosen: 'true', drawn: false },
      ...Object.values(labels.pageDesigns).map(({ label, description }) => ({ words: `${label} ${description}`, chosen: 'false', drawn: true })),
    ])
    expect(dialogButton(newPage.t('preview.open'))).toBeUndefined()
  })

  it('makes the page from the design picked, in both languages, without what the store has off', async () => {
    setTenant({ promotionsEnabled: false, availableLocales: ['el', 'en'] })
    const key = 'page:summer-offer'
    const created = detail(key, 'page', { settings: { seoTitle: 'Καλοκαίρι' }, sections: {}, order: [] })
    const made = { [`${documentUrl(key)}/draft`]: created, [documentUrl(key)]: created }
    serve(made)
    const wrapper = await open()

    await fill(wrapper, 'Καλοκαίρι', 'summer-offer')
    await pick('campaign')
    serve(made, [...LIST, row(key, 'page')])
    dialogButton(newPage.t('create')).click()
    await navigated(() => expect(useRoute().query.doc).toBe(key))

    const { draft, i18n } = api.callsTo(`${documentUrl(key)}/draft`)[0]!.options.body as { draft: BuilderDocument & { settings: unknown }, i18n: BuilderOverlay }
    expect(draft.settings).toEqual({ seoTitle: 'Καλοκαίρι' })
    expect(draft.order.map(id => draft.sections[id]!.type.split('@')[0])).toEqual(['hero_banner', 'products_grid', 'features_grid', 'faq', 'cta_banner'])
    expect(draft.sections[draft.order[0]!]!.settings.heading).toBe('Το όνομα της προσφοράς')
    expect(i18n.en![draft.order[0]!]!['/heading']).toBe('The name of the offer')
  })

  it('shows a design as the store draws it, before anything is made', async () => {
    const wrapper = await open()
    await fill(wrapper, '', '')
    await pick('visit')

    dialogButton(newPage.t('preview.open')).click()
    await flushPromises()

    const preview = [...document.querySelectorAll('[role="dialog"]')].at(-1)!
    expect(preview.textContent).toContain(labels.pageDesigns.visit.label)
    expect(preview.querySelector('iframe')!.getAttribute('src')).toBe(`/?${BUILDER_CANVAS_QUERY}`)
    // The design itself in place of the home page, under its own name.
    const { key, copy, name } = wrapper.findAllComponents({ name: 'BuilderCanvas' }).flatMap(canvas => canvas.props('preview') ?? [])[0]
    expect([key, name]).toEqual(['template:home', labels.pageDesigns.visit.label])
    expect(copy.draft.order.map((id: string) => copy.draft.sections[id].type.split('@')[0])).toEqual(['hero_banner', 'business_hours', 'location_map', 'features_grid', 'contact_panel'])
    expect(api.callsTo('/api/builder/documents/*').filter(call => call.options?.method === 'PUT')).toHaveLength(0)
  })

  it.each([
    ['an address the store already uses', 'blog', 'errors.addressReserved'],
    ['an address a page already has', 'summer-sale', 'errors.addressTaken'],
    ['an address that is not lowercase Latin', 'Καλοκαίρι', 'errors.addressFormat'],
    ['an address that starts with a hyphen', '-sale', 'errors.addressStart'],
  ])('refuses %s without asking the store', async (_case, address, error) => {
    const wrapper = await open()

    await fill(wrapper, 'Σελίδα', address)
    dialogButton(newPage.t('create')).click()
    await vi.waitFor(() => expect(dialog().textContent).toContain(newPage.t(error)))

    expect(api.callsTo('/api/builder/documents/*').filter(call => call.options?.method === 'PUT')).toHaveLength(0)
  })

  it('says in the store\'s words why it made no page, past the store\'s limit', async () => {
    const refusal = makeBuilderDocumentInvalidError([makeBuilderProblem({ document: null, code: 'too_many_pages', message: 'Ένα κατάστημα έχει έως 100 σελίδες.', params: null })])
    serve({ [`${documentUrl('page:one-more')}/draft`]: failWith(400, refusal) })
    const wrapper = await open()

    await fill(wrapper, 'Μία ακόμη', 'one-more')
    dialogButton(newPage.t('create')).click()
    await vi.waitFor(() => expect(document.body.textContent).toContain('Ένα κατάστημα έχει έως 100 σελίδες.'))

    expect(useRoute().query.doc).toBeUndefined()
  })

  describe('from a design the person gives', () => {
    const KEY = 'page:our-story'
    const READY = { available: true, settingsUrl: null, budget: { exhausted: false, resetsAt: '2026-12-01T00:00:00+02:00' } }
    const created = detail(KEY, 'page', { settings: { seoTitle: 'Η ιστορία μας' }, sections: {}, order: [] })
    const made = { '/api/builder/assistant': READY, [`${documentUrl(KEY)}/draft`]: created, [documentUrl(KEY)]: created }
    const fetchMock = vi.fn<typeof fetch>()
    const reads = (...events: [string, unknown][]) => new Response(
      events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(''),
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    )
    const start = () => [...dialog().querySelectorAll('label')].find(item => item.textContent?.includes(newPage.t('start.reference.label')))
    const writes = () => api.callsTo('/api/builder/documents/*').filter(call => call.options?.method === 'PUT').map(({ url }) => url)

    beforeEach(() => {
      vi.stubGlobal('fetch', fetchMock)
      measure.mockResolvedValue({ width: 1000, height: 1000 })
      draw.mockResolvedValue([{ mediaType: 'image/png', data: 'AAAA' }])
    })

    async function choose() {
      serve(made)
      const wrapper = await open()
      await fill(wrapper, 'Η ιστορία μας', 'our-story')
      start()!.querySelector<HTMLElement>('[role="radio"]')!.click()
      await flushPromises()
      return wrapper
    }

    async function give() {
      window.dispatchEvent(Object.assign(new Event('paste', { cancelable: true }), { clipboardData: { files: [new File(['x'], 'σχέδιο.png', { type: 'image/png' })] } }))
      await flushPromises()
    }

    it('makes the empty page, opens it and shows the plan in the assistant, with nothing built', async () => {
      await choose()
      await give()
      fetchMock.mockResolvedValueOnce(reads(['plan', plan], ['done', {}]))
      serve(made, [...LIST, row(KEY, 'page')])

      dialogButton(newPage.t('create')).click()
      await navigated(() => expect(useRoute().query.doc).toBe(KEY))
      await vi.waitFor(() => expect(useBuilderAssistantStore().review?.documentKey).toBe(KEY))

      expect(writes()).toEqual([`${documentUrl(KEY)}/draft`])
      expect(api.callsTo(`${documentUrl(KEY)}/draft`)[0]!.options.body).toEqual({ draft: { sections: {}, order: [], settings: { seoTitle: 'Η ιστορία μας' } }, i18n: {} })
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/builder/assistant/plan'])
      expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toMatchObject({ documentKey: KEY, references: { textsAreMine: false } })
      expect(useBuilderAssistantStore().open).toBe(true)
    })

    it('keeps the empty page when the design is not read, says why, and reads it again without a second page', async () => {
      const wrapper = await choose()
      await give()
      fetchMock.mockResolvedValueOnce(reads(['error', { message: 'x', code: 'provider_error' }]))
      serve(made, [...LIST, row(KEY, 'page')])
      const words = componentTexts(assistantSource, 'Assistant.vue')

      dialogButton(newPage.t('create')).click()
      await navigated(() => expect(useRoute().query.doc).toBe(KEY))
      await vi.waitFor(() => expect(wrapper.text()).toContain(words.t('error.codes.provider_error')))
      await vi.waitFor(() => expect(useBuilderEditorStore().opened[KEY]?.copy.draft.order).toEqual([]))

      fetchMock.mockResolvedValueOnce(reads(['plan', plan], ['done', {}]))
      await wrapper.findAll('button').find(item => item.text() === words.t('error.retry'))!.trigger('click')
      await vi.waitFor(() => expect(useBuilderAssistantStore().review?.documentKey).toBe(KEY))

      expect(writes()).toEqual([`${documentUrl(KEY)}/draft`])
    })

    it('makes no page without a design, nor with a picture that cannot be sent', async () => {
      await choose()

      dialogButton(newPage.t('create')).click()
      await vi.waitFor(() => expect(dialog().textContent).toContain(newPage.t('errors.referenceRequired')))
      await give()
      draw.mockResolvedValue(undefined)
      dialogButton(newPage.t('create')).click()
      await vi.waitFor(() => expect(dialog().textContent).toContain(componentTexts(fieldSource, 'ReferenceField.vue').t('problems.imageBroken')))

      expect(writes()).toEqual([])
      expect(fetchMock).not.toHaveBeenCalled()
    })

    const create = () => dialogButton(newPage.t('create'))
    /** A picture whose drawing waits until the dialog lets it go. */
    const drawsForEver = () => draw.mockImplementation((_file: File, _tiles: unknown, signal: AbortSignal) => new Promise(resolve => signal.addEventListener('abort', () => resolve(undefined))))

    it.each([
      ['Cancel', () => dialogButton(newPage.t('cancel')).click()],
      ['the cross', () => dialog().querySelector<HTMLButtonElement>('[data-slot="close"]')!.click()],
      ['Escape', () => dialog().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))],
      ['a press outside', () => document.querySelector('[data-slot="overlay"]')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))],
    ])('makes no page and sends nothing when closed by %s while the pictures are drawn', async (_how, close) => {
      const wrapper = await choose()
      await give()
      drawsForEver()
      create().click()
      await vi.waitFor(() => expect(draw).toHaveBeenCalled())

      close()
      await vi.waitFor(() => expect(wrapper.findComponent({ name: 'BuilderNewPage' }).props('open')).toBe(false))
      await flushPromises()

      expect(draw.mock.calls[0]![2].aborted).toBe(true)
      expect(writes()).toEqual([])
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('makes no page when closed in the very moment the last picture is drawn', async () => {
      await choose()
      await give()
      const drawing = Promise.withResolvers<unknown>()
      draw.mockReturnValue(drawing.promise)
      create().click()
      await vi.waitFor(() => expect(draw).toHaveBeenCalled())

      drawing.resolve([{ mediaType: 'image/png', data: 'AAAA' }])
      dialogButton(newPage.t('cancel')).click()
      await flushPromises()

      expect(writes()).toEqual([])
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('makes no page when closed after the budget ran out while the pictures were drawn', async () => {
      await choose()
      await give()
      drawsForEver()
      create().click()
      await vi.waitFor(() => expect(draw).toHaveBeenCalled())
      useBuilderAssistantStore().state = { ...READY, budget: { ...READY.budget, exhausted: true } }
      await flushPromises()

      dialogButton(newPage.t('cancel')).click()
      await flushPromises()

      expect(writes()).toEqual([])
      expect(useRoute().query.doc).toBeUndefined()
    })

    it('keeps the design when the budget runs out as the page is made, says why it was not read, and reads it for that page later', async () => {
      const wrapper = await choose()
      await give()
      const words = componentTexts(assistantSource, 'Assistant.vue')
      const press = async (name: string) => {
        await wrapper.findAll('button').find(item => item.text() === name)!.trigger('click')
        await flushPromises()
      }
      const answer = Promise.withResolvers<typeof created>()
      serve({ ...made, [`${documentUrl(KEY)}/draft`]: () => answer.promise }, [...LIST, row(KEY, 'page')])
      create().click()
      await vi.waitFor(() => expect(writes()).toHaveLength(1))
      useBuilderAssistantStore().state = { ...READY, budget: { ...READY.budget, exhausted: true } }
      answer.resolve(created)

      await navigated(() => expect(useRoute().query.doc).toBe(KEY))
      await vi.waitFor(() => expect(wrapper.text()).toContain(words.t('design.failed')))
      expect(wrapper.text()).toContain(words.t('error.codes.budget_exhausted'))
      expect(fetchMock).not.toHaveBeenCalled()

      await press(words.t('unreachable.retry'))
      fetchMock.mockResolvedValueOnce(reads(['plan', plan], ['done', {}]))
      await press(words.t('error.retry'))

      await vi.waitFor(() => expect(useBuilderAssistantStore().review?.documentKey).toBe(KEY))
      expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toMatchObject({ documentKey: KEY, references: { images: [{ data: 'AAAA' }] } })
      expect(writes()).toHaveLength(1)
    })

    it('stays open from when the store is asked to make the page until it answers', async () => {
      await choose()
      await give()
      const answer = Promise.withResolvers<typeof created>()
      serve({ ...made, [`${documentUrl(KEY)}/draft`]: () => answer.promise })
      fetchMock.mockResolvedValueOnce(reads(['plan', plan], ['done', {}]))
      create().click()
      await vi.waitFor(() => expect(writes()).toHaveLength(1))
      await flushPromises()

      expect(dialogButton(newPage.t('cancel')).disabled).toBe(true)
      expect(dialog().querySelector<HTMLButtonElement>('[data-slot="close"]')!.disabled).toBe(true)
      answer.resolve(created)
      await navigated(() => expect(useRoute().query.doc).toBe(KEY))
    })

    it('says before "Create" which page of the assistant loses its plan, and only for a page from a design', async () => {
      const wrapper = await choose()
      const assistant = useBuilderAssistantStore()
      const words = newPage.t('unfinished.title', { page: labels.templates.home })
      expect(dialog().textContent).not.toContain(words)
      fetchMock.mockResolvedValueOnce(reads(['plan', plan], ['done', {}]))
      await assistant.readDesign('template:home', { images: [], html: '<p>x</p>', textsAreMine: false }, 'x')
      await flushPromises()

      expect(dialog().textContent).toContain(words)
      expect(dialog().textContent!.indexOf(words)).toBeLessThan(dialog().textContent!.lastIndexOf(newPage.t('create')))
      ;[...dialog().querySelectorAll<HTMLElement>('[role="radio"]')][0]!.click()
      await flushPromises()
      expect(dialog().textContent).not.toContain(words)
      wrapper.unmount()
    })

    it('stops asking for a design once there is one', async () => {
      await choose()
      create().click()
      await vi.waitFor(() => expect(dialog().textContent).toContain(newPage.t('errors.referenceRequired')))

      await give()

      expect(dialog().textContent).not.toContain(newPage.t('errors.referenceRequired'))
    })

    it('goes back to an empty page when the month\'s budget runs out meanwhile', async () => {
      await choose()

      useBuilderAssistantStore().state = { ...READY, budget: { ...READY.budget, exhausted: true } }
      await flushPromises()

      expect(start()).toBeUndefined()
      expect(dialog().querySelector('[role="radio"]')!.getAttribute('aria-checked')).toBe('true')
    })

    it('takes a paste alone while the assistant\'s own field is under it', async () => {
      serve(made)
      // In the page itself: an open dialog puts the rest of it out of reach.
      const wrapper = await mountSuspended(framed(session), { route: '/_builder', attachTo: document.body })
      await vi.waitFor(() => expect(useBuilderEditorStore().status).toBe('ready'))
      const words = componentTexts(assistantSource, 'Assistant.vue')
      useBuilderAssistantStore().show()
      await flushPromises()
      await wrapper.findAll('button').find(item => item.text() === words.t('design.start'))!.trigger('click')
      await flushPromises()
      await fill(wrapper, 'Η ιστορία μας', 'our-story')
      start()!.querySelector<HTMLElement>('[role="radio"]')!.click()
      await flushPromises()

      await give()

      expect(dialog().textContent).toContain('σχέδιο.png')
      expect(wrapper.get('[data-builder-assistant]').text()).not.toContain('σχέδιο.png')
      wrapper.unmount()
    })

    describe('a plan that comes', () => {
      const editorTexts = componentTexts(editorSource, 'Editor.vue')
      const waits = editorTexts.t('planWaits.title')
      const told = () => useToast().toasts.value.filter(({ title, open }) => open && title === waits)
      const read = async () => {
        fetchMock.mockResolvedValueOnce(reads(['plan', plan], ['done', {}]))
        await useBuilderAssistantStore().readDesign('template:home', { images: [], html: '<p>x</p>', textsAreMine: false }, 'x')
        await flushPromises()
      }

      it('while the assistant is closed is told once, with the way to it, until it is opened', async () => {
        serve(made)
        const wrapper = await open()

        await read()

        expect(told()).toHaveLength(1)
        expect(told()[0]!.description).toContain(labels.templates.home)
        expect(wrapper.get('.nuxt-announcer').text()).not.toContain(waits)
        expect(wrapper.find('button[aria-label="Βοηθός: ένα πλάνο περιμένει"]').exists()).toBe(true)

        ;(told()[0]!.actions![0]!.onClick as () => void)()
        await flushPromises()
        expect(useBuilderAssistantStore().open).toBe(true)
        expect(told()).toEqual([])
      })

      // A notice taken back is off the list 200 ms later: one that came meanwhile is another.
      it('right after the assistant was closed is told for as long as any notice', async () => {
        serve(made)
        await open()
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        try {
          useBuilderAssistantStore().show()
          await flushPromises()
          useBuilderAssistantStore().open = false
          await flushPromises()
          await read()
          expect(told()).toHaveLength(1)

          await vi.advanceTimersByTimeAsync(1000)

          expect(told()).toHaveLength(1)
        }
        finally {
          vi.useRealTimers()
        }
      })

      it('while the person is elsewhere in the editor, with the assistant open, is said to a screen reader alone', async () => {
        serve(made)
        const wrapper = await open()
        useBuilderAssistantStore().open = true
        await flushPromises()
        ;(document.activeElement as HTMLElement | null)?.blur()

        await read()

        await vi.waitFor(() => expect(wrapper.get('.nuxt-announcer').text()).toBe(waits))
        expect(told()).toEqual([])
      })
    })

    it.each([
      ['without an AI profile', { ...READY, available: false }],
      ['whose month\'s budget is used up', { ...READY, budget: { ...READY.budget, exhausted: true } }],
    ])('is no choice in a store %s', async (_which, state) => {
      serve({ ...made, '/api/builder/assistant': state })
      const wrapper = await open()
      await fill(wrapper, '', '')

      expect(start()).toBeUndefined()
      expect(dialog().querySelectorAll('[role="radio"]')).toHaveLength(1 + Object.keys(labels.pageDesigns).length)
    })
  })

  it('offers STAFF no new page', async () => {
    const wrapper = await open('/_builder', { ...session, staff: { ...session.staff, role: 'staff' } })

    expect(wrapper.find(`button[aria-label="${labels.windows.newPage}"]`).exists()).toBe(false)
  })

  it('deletes a page against the revision it holds, then opens the home page', async () => {
    serve({ [documentUrl('page:summer-sale')]: (_url: string, options?: { method?: string }) => options?.method === 'DELETE' ? undefined : ABOUT })
    const wrapper = await open('/_builder?doc=page:summer-sale&panel=page')

    await wrapper.findAll('button').find(item => item.text() === pageSettings.t('delete.action'))!.trigger('click')
    await flushPromises()
    dialogButton(pageSettings.t('delete.confirm')).click()
    await navigated(() => expect(useRoute().query.doc).toBe('template:home'))

    const deleted = api.callsTo(documentUrl('page:summer-sale')).filter(call => call.options?.method === 'DELETE')
    expect(deleted.map(call => call.options.headers)).toEqual([{ 'If-Match': String(ABOUT.draftRevision) }])
    expect(useBuilderEditorStore().opened['page:summer-sale']).toBeUndefined()
  })

  it('says why the store kept a page another links to, and keeps it open', async () => {
    const refusal = makeBuilderDocumentInvalidError([makeBuilderProblem({ document: null, message: 'Αυτή τη σελίδα τη συνδέει η Αρχική σελίδα.', params: null })])
    serve({ [documentUrl('page:summer-sale')]: (_url: string, options?: { method?: string }) => options?.method === 'DELETE' ? failWith(400, refusal)() : ABOUT })
    const wrapper = await open('/_builder?doc=page:summer-sale&panel=page')

    await wrapper.findAll('button').find(item => item.text() === pageSettings.t('delete.action'))!.trigger('click')
    await flushPromises()
    dialogButton(pageSettings.t('delete.confirm')).click()
    await vi.waitFor(() => expect(document.body.textContent).toContain('Αυτή τη σελίδα τη συνδέει η Αρχική σελίδα.'))

    expect(useRoute().query.doc).toBe('page:summer-sale')
    expect(useBuilderEditorStore().opened['page:summer-sale']).toBeDefined()
  })

  it('hands a page someone saved since to the conflict dialog, and keeps it', async () => {
    const conflict = { detail: 'Someone else changed this document since you opened it.', code: 'revision_conflict', currentRevision: 9, updatedBy: { id: 9, name: 'Νίκος' }, updatedAt: '2026-12-01T10:05:00+02:00', agent: null }
    serve({ [documentUrl('page:summer-sale')]: (_url: string, options?: { method?: string }) => options?.method === 'DELETE' ? failWith(409, conflict)() : ABOUT })
    const wrapper = await open('/_builder?doc=page:summer-sale&panel=page')

    await wrapper.findAll('button').find(item => item.text() === pageSettings.t('delete.action'))!.trigger('click')
    await flushPromises()
    dialogButton(pageSettings.t('delete.confirm')).click()
    await vi.waitFor(() => expect(useBuilderAutosaveStore().stateOf('page:summer-sale')).toBe('conflict'))

    expect(useBuilderEditorStore().opened['page:summer-sale']).toBeDefined()
    expect(useRoute().query.doc).toBe('page:summer-sale')
  })

  it('leaves nothing to undo of a deleted page, and Back does not return to it', async () => {
    serve({
      [documentUrl('page:summer-sale')]: (_url: string, options?: { method?: string }) => options?.method === 'DELETE' ? undefined : ABOUT,
      [`${documentUrl('page:summer-sale')}/draft`]: ABOUT,
    })
    const wrapper = await open('/_builder?doc=page:summer-sale&panel=page')
    const editor = useBuilderEditorStore()
    editor.change('page:summer-sale', setBuilderPageSetting(editor.opened['page:summer-sale']!.copy, 'seoTitle', 'Καλοκαίρι'))
    await flushPromises()
    expect(editor.canUndo).toBe(true)
    const historyLength = window.history.length

    await wrapper.findAll('button').find(item => item.text() === pageSettings.t('delete.action'))!.trigger('click')
    await flushPromises()
    dialogButton(pageSettings.t('delete.confirm')).click()
    await navigated(() => expect(useRoute().query.doc).toBe('template:home'))

    expect(editor.canUndo).toBe(false)
    expect(window.history.length).toBe(historyLength)
  })

  it('offers no delete for a page type of the store', async () => {
    const wrapper = await open('/_builder?panel=page')

    expect(wrapper.findAll('button').some(item => item.text() === pageSettings.t('delete.action'))).toBe(false)
  })
})

describe('sharing a preview', () => {
  const shareTexts = componentTexts(shareSource, 'ShareDialog.vue')

  /** The store's documents, listed as `documents`, with no share link made yet. */
  const store = (documents: typeof LIST) => api.routes({
    ...BRAND_GUIDE_ROUTE,
    '/api/products': { count: 1, results: [{ id: 3, slug: 'charger', translations: { el: { name: 'Φορτιστής USB-C' } } }] },
    '/api/builder/documents': documents,
    '/api/builder/presence': NOBODY_ELSE,
    '/api/builder/preview-links': [],
    [documentUrl('template:home')]: HOME,
    [documentUrl('group:header')]: HEADER,
    [documentUrl('group:footer')]: FOOTER,
  })

  /** Opens the share dialog and answers the parts of the store it says the link shows. */
  async function covered(wrapper: Awaited<ReturnType<typeof open>>) {
    await wrapper.get(`button[aria-label="${labels.windows.share}"]`).trigger('click')
    await flushPromises()
    const dialog = document.querySelector('[role="dialog"]')!
    return { text: dialog.textContent!, parts: [...dialog.querySelectorAll('[data-share-covers] li')].map(item => item.textContent!.trim()) }
  }

  it('names the page and every section group the store has, as the link freezes them', async () => {
    store(LIST)
    const wrapper = await open()

    const { parts } = await covered(wrapper)

    expect(parts).toEqual(['Αρχική σελίδα', labels.groups.header, labels.groups.footer])
  })

  it.each([
    ['template:search', '/_builder/preview/tok?page=search&query=Φορτιστής'],
    ['template:products', '/_builder/preview/tok?page=products'],
  ])('makes a link to %s that has something to show', async (key, address) => {
    store(LIST)
    const wrapper = await open(`/_builder?doc=${key}`)
    vi.spyOn(useBuilderShareStore(), 'create').mockResolvedValue({ id: 2, token: 'tok' } as never)
    await covered(wrapper)

    const dialog = document.querySelector('[role="dialog"]')!
    ;[...dialog.querySelectorAll('button')].find(button => button.textContent!.trim() === shareTexts.t('create'))!.click()
    await flushPromises()

    const made = dialog.querySelector<HTMLInputElement>(`input[aria-label="${shareTexts.t('created.label')}"]`)!.value
    expect(decodeURIComponent(made.slice(window.location.origin.length))).toBe(address)
  })

  it.each([
    ['is found', { count: 1, results: [{ id: 3, slug: 'charger', translations: { el: { name: 'Φορτιστής USB-C' } } }] }, '/_builder/preview/tok?page=search&query=Φορτιστής'],
    ['cannot be read', undefined, '/_builder/preview/tok?page=search'],
  ])('makes a link to the search only once the product it searches for %s', async (_what, products, address) => {
    const { promise, resolve, reject } = Promise.withResolvers<unknown>()
    store(LIST)
    const wrapper = await open('/_builder?doc=template:search')
    // The canvas has found the product by then: the dialog's own read is the one held.
    clearNuxtData()
    api.routes({ '/api/products': () => promise, '/api/builder/preview-links': [] })
    vi.spyOn(useBuilderShareStore(), 'create').mockResolvedValue({ id: 2, token: 'tok' } as never)
    await covered(wrapper)
    const dialog = document.querySelector('[role="dialog"]')!
    const made = () => dialog.querySelector<HTMLInputElement>(`input[aria-label="${shareTexts.t('created.label')}"]`)?.value

    ;[...dialog.querySelectorAll('button')].find(button => button.textContent!.trim() === shareTexts.t('create'))!.click()
    await flushPromises()
    expect(made()).toBeUndefined()

    if (products) resolve(products)
    else reject(new Error('503'))
    await flushPromises()
    await vi.waitFor(() => expect(decodeURIComponent(made()!.slice(window.location.origin.length))).toBe(address))
  })

  it('names no header in a store that has no header group', async () => {
    store(LIST.filter(({ key }) => key !== 'group:header'))
    const wrapper = await open()

    const { text, parts } = await covered(wrapper)

    expect(parts).toEqual(['Αρχική σελίδα', labels.groups.footer])
    expect(text).not.toContain(labels.groups.header)
    expect(text.toLocaleLowerCase('el')).not.toContain('κεφαλίδα')
  })
})

// The bar keeps whether a window is open, also while the page under it is read.
describe('a window of the bar about the page', () => {
  const version = (number: number) => ({ id: number, number, kind: 'publish', note: '', createdAt: '2026-11-02T10:00:00+02:00', createdBy: null, sizeBytes: 10, blockTypes: [], catalogueHash: 'h', restoredFrom: null })
  const versionsOf = (key: string) => `${documentUrl(key)}/versions`
  const listOf = (number: number) => ({ count: 1, totalPages: 1, results: [version(number)] })
  const { t } = componentTexts(historySource, 'VersionHistory.vue')
  const dialog = () => document.querySelector('[role="dialog"]')

  beforeEach(() => {
    api.routes({
      ...BRAND_GUIDE_ROUTE,
      '/api/builder/documents': LIST,
      '/api/builder/presence': NOBODY_ELSE,
      '/api/builder/preview-links': [],
      [documentUrl('template:home')]: HOME,
      [documentUrl('group:header')]: HEADER,
      [documentUrl('group:footer')]: FOOTER,
      [documentUrl('page:summer-sale')]: ABOUT,
      [versionsOf('page:summer-sale')]: listOf(4),
      [versionsOf('template:home')]: listOf(9),
    })
  })

  it.each([
    ['history', t('kind.publish', { number: 4 }), t('kind.publish', { number: 9 })],
    ['share', '/summer-sale', 'Αρχική σελίδα'],
  ] as const)('closes with it, and is the next page\'s once it is opened there: %s', async (name, its, next) => {
    const wrapper = await open('/_builder?doc=page:summer-sale')
    const trigger = () => wrapper.get(`button[aria-label="${labels.windows[name]}"]`)
    await trigger().trigger('click')
    await vi.waitFor(() => expect(dialog()?.textContent).toContain(its))

    // As the browser's Back does: the address names another page.
    await useRouter().push('/_builder')
    await vi.waitFor(() => expect(Object.keys(useBuilderEditorStore().opened)).toContain('template:home'))
    await flushPromises()
    expect(useBuilderEditorStore().status).toBe('ready')
    await vi.waitFor(() => expect(dialog()).toBeNull())

    await trigger().trigger('click')
    await vi.waitFor(() => expect(dialog()?.textContent).toContain(next))
    expect(dialog()!.textContent).not.toContain(its)
  })
})

describe('the assistant', () => {
  const assistantTexts = componentTexts(assistantSource, 'Assistant.vue')
  const RESETS_AT = '2026-12-01T00:00:00+02:00'
  const READY = { available: true, settingsUrl: null, budget: { exhausted: false, resetsAt: RESETS_AT } }
  const SETTINGS_URL = 'https://api.test/el/admin/tenant/tenant/1/change/'
  let canvas: MessagePort
  let sent: ReturnType<typeof vi.fn<MessagePort['postMessage']>>
  const fetchMock = vi.fn<typeof fetch>()

  /** What the gateway answers for the hero's heading: shorter, in two languages. */
  const answer = () => new Response(
    ['delta', { text: 'Έγινε.' }].length
      ? [
          ['delta', { text: 'Έγινε.' }],
          ['proposal', {
            draft: { ...HOME.draft, sections: { ...HOME.draft.sections, hero: { ...HOME.draft.sections.hero, settings: { heading: 'Ενέργεια' } } } },
            i18n: { en: { hero: { '/heading': 'Energy' } } },
          }],
          ['done', {}],
        ].map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('')
      : '',
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
  )

  /** The store's answers, and what the assistant's state is in this test. */
  const serve = (state: Record<string, unknown> = READY) => api.routes({
    ...BRAND_GUIDE_ROUTE,
    '/api/builder/documents': LIST,
    '/api/builder/presence': NOBODY_ELSE,
    '/api/builder/assistant': state,
    [documentUrl('template:home')]: HOME,
    [documentUrl('group:header')]: HEADER,
    [documentUrl('group:footer')]: FOOTER,
    [documentUrl('page:summer-sale')]: ABOUT,
  })

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    serve()
  })

  async function openAssistant(route = '/_builder?node=template:home/hero', as = session) {
    const wrapper = await open(route, as)
    canvas = new MessageChannel().port1
    sent = vi.fn<MessagePort['postMessage']>()
    vi.spyOn(canvas, 'postMessage').mockImplementation(sent)
    Object.defineProperty(wrapper.get('iframe').element, 'contentWindow', { value: canvas, configurable: true })
    return wrapper
  }

  const tab = (wrapper: Awaited<ReturnType<typeof open>>) => wrapper.findAll('[role="tab"]').find(item => item.text() === 'Βοηθός')!
  const button = (wrapper: Awaited<ReturnType<typeof open>>, name: string) => wrapper.findAll('button').find(item => item.text() === name || item.attributes('aria-label') === name)!

  it('is a tab beside the settings, and the top bar\'s labelled button opens it', async () => {
    const wrapper = await openAssistant()
    const prompt = `textarea[placeholder="${assistantTexts.t('placeholder')}"]`
    expect(wrapper.find(prompt).exists()).toBe(false)

    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()

    expect(useBuilderAssistantStore().open).toBe(true)
    expect(wrapper.find(prompt).exists()).toBe(true)
    expect(tab(wrapper).attributes('aria-selected')).toBe('true')
  })

  it.each([
    ['beside the preview, with no dialog that hides the editor from a screen reader', false, 0],
    ['in a drawer where the panes do not fit', true, 1],
  ])('opens %s', async (_case, narrow, dialogs) => {
    vi.spyOn(window, 'matchMedia').mockImplementation(query => Object.assign(new EventTarget(), {
      matches: narrow && query === '(width < 64rem)', media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined,
    }) as MediaQueryList)
    const wrapper = await openAssistant()

    await button(wrapper, 'Βοηθός').trigger('click')

    await vi.waitFor(() => expect(wrapper.find(`textarea[placeholder="${assistantTexts.t('placeholder')}"]`).exists()).toBe(true))
    await vi.waitFor(() => expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(dialogs))
    wrapper.unmount()
  })

  it('opens from the section\'s own toolbar, and lists the asks its block offers', async () => {
    const wrapper = await openAssistant()

    await button(wrapper, 'Ρωτήστε τον βοηθό').trigger('click')
    await flushPromises()

    const asks = wrapper.findAll('button').map(item => item.text()).filter(text => text !== '')
    expect(asks).toEqual(expect.arrayContaining([assistantTexts.t('asks.shorter.label'), assistantTexts.t('asks.warmer.label'), assistantTexts.t('asks.ideas.label'), assistantTexts.t('asks.reorder.label')]))
    expect(wrapper.text()).toContain('Κεντρικό banner')
  })

  /** The scope switch's option labelled `label`: its radio. */
  const scopeOption = (wrapper: Awaited<ReturnType<typeof open>>, label: string) =>
    wrapper.findAll('[role="radiogroup"] [data-slot="item"]').find(item => item.text() === label)!.get('[role="radio"]')

  const checked = (option: ReturnType<typeof scopeOption>) => option.attributes('aria-checked')

  async function choose(wrapper: Awaited<ReturnType<typeof open>>, label: string) {
    await scopeOption(wrapper, label).trigger('click')
    await flushPromises()
  }

  it('names its scope switch, asks about the whole page on request with the page\'s own asks, and goes back to the section when another is picked', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer()))
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="radiogroup"]').text()).toContain(assistantTexts.t('scope.label'))
    expect(checked(scopeOption(wrapper, 'Ενέργεια για όλη τη μέρα'))).toBe('true')

    await choose(wrapper, assistantTexts.t('scope.page'))

    expect(checked(scopeOption(wrapper, assistantTexts.t('scope.page')))).toBe('true')
    expect(button(wrapper, assistantTexts.t('asks.shorter.label'))).toBeUndefined()
    await button(wrapper, assistantTexts.t('asks.pageReview.label')).trigger('click')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toMatchObject({ documentKey: 'template:home', nodeId: null, mode: 'change', message: assistantTexts.t('asks.pageReview.message') })

    await button(wrapper, assistantTexts.t('new')).trigger('click')
    await useBuilderEditorView().select('template:home/grid')
    await flushPromises()
    expect(checked(scopeOption(wrapper, assistantTexts.t('scope.page')))).toBe('false')
    expect(button(wrapper, assistantTexts.t('asks.pageReview.label'))).toBeUndefined()
  })

  it('asks about the open page, never the header, when a header section is selected', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer()))
    const wrapper = await openAssistant('/_builder?node=group:header/menu')
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()

    await choose(wrapper, assistantTexts.t('scope.page'))
    await button(wrapper, assistantTexts.t('asks.pageReview.label')).trigger('click')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())

    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toMatchObject({ documentKey: 'template:home', nodeId: null })
  })

  it('keeps the whole page when the panel closes and opens, and a section\'s own button gives the ask back to it', async () => {
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()
    await choose(wrapper, assistantTexts.t('scope.page'))

    useBuilderAssistantStore().open = false
    await flushPromises()
    useBuilderAssistantStore().show()
    await flushPromises()
    expect(checked(scopeOption(wrapper, assistantTexts.t('scope.page')))).toBe('true')

    await button(wrapper, 'Ρωτήστε τον βοηθό').trigger('click')
    await flushPromises()
    expect(checked(scopeOption(wrapper, assistantTexts.t('scope.page')))).toBe('false')
  })

  it('offers the page\'s asks when nothing is selected, missing translations only to a store of several languages', async () => {
    const wrapper = await openAssistant('/_builder')
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(assistantTexts.t('empty.page'))
    expect(button(wrapper, assistantTexts.t('asks.pageReview.label'))).toBeDefined()
    expect(button(wrapper, assistantTexts.t('asks.pageTranslate.label'))).toBeUndefined()

    setTenant({ availableLocales: ['el', 'en'] })
    await flushPromises()
    expect(button(wrapper, assistantTexts.t('asks.pageTranslate.label'))).toBeDefined()
  })

  it('opens on Ctrl+K and Cmd+K, wherever the focus is, and on the canvas\'s word that it was pressed there', async () => {
    const wrapper = await openAssistant()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }))
    await flushPromises()
    expect(useBuilderAssistantStore().open).toBe(true)

    useBuilderAssistantStore().open = false
    await flushPromises()
    window.dispatchEvent(new MessageEvent('message', { data: { channel: BUILDER_CANVAS_CHANNEL, type: 'assistant' }, source: canvas, origin: window.location.origin }))
    await flushPromises()

    expect(useBuilderAssistantStore().open).toBe(true)
    expect(wrapper.find('textarea').exists()).toBe(true)
  })

  it('opens on the same key of a Greek keyboard, which types another letter', async () => {
    await openAssistant()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'κ', code: 'KeyK', ctrlKey: true, bubbles: true }))
    await flushPromises()

    expect(useBuilderAssistantStore().open).toBe(true)
  })

  it('offers STAFF none of it: they may look, not change', async () => {
    const wrapper = await openAssistant('/_builder', { ...session, staff: { ...session.staff, role: 'staff' as const } })

    expect(button(wrapper, 'Βοηθός')).toBeUndefined()
    expect(tab(wrapper)).toBeUndefined()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
    expect(useBuilderAssistantStore().open).toBe(false)
    expect(api.callsTo('/api/builder/assistant')).toHaveLength(0)
  })

  it('says the store has set up no AI, with the way to do it for who may, and what to ask for who may not', async () => {
    serve({ available: false, settingsUrl: SETTINGS_URL, budget: { exhausted: false, resetsAt: RESETS_AT } })
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain(assistantTexts.t('noProfile.manage'))
    expect(wrapper.find(`a[href="${SETTINGS_URL}"]`).exists()).toBe(true)
    expect(wrapper.get('textarea').attributes('disabled')).toBeDefined()

    useBuilderAssistantStore().state = { available: false, settingsUrl: null, budget: { exhausted: false, resetsAt: RESETS_AT } }
    await flushPromises()
    expect(wrapper.text()).toContain(assistantTexts.t('noProfile.ask'))
    expect(wrapper.find(`a[href="${SETTINGS_URL}"]`).exists()).toBe(false)
  })

  it('says when the month\'s budget renews, as the store wrote the date', async () => {
    serve({ ...READY, budget: { exhausted: true, resetsAt: RESETS_AT } })
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(assistantTexts.t('budget.description', { date: '1 Δεκεμβρίου' }))
    expect(wrapper.get('textarea').attributes('disabled')).toBeDefined()
  })

  it('asks as a suggestion says, then lists the changes with Keep and Undo, and shows them in the preview before they are kept', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer()))
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()

    await button(wrapper, assistantTexts.t('asks.shorter.label')).trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain(assistantTexts.t('review.keep')))
    await flushPromises()

    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toMatchObject({ documentKey: 'template:home', nodeId: 'hero', mode: 'change', message: assistantTexts.t('asks.shorter.message') })
    expect(wrapper.text()).toContain('Ενέργεια για όλη τη μέρα')
    expect(wrapper.text()).toContain('EN')
    expect(wrapper.text()).toContain('Energy')
    // The editor's own copy is untouched; the canvas is sent what keeping would make, with the section to outline.
    expect(useBuilderEditorStore().opened['template:home']!.copy.draft.sections.hero!.settings.heading).toBe('Ενέργεια για όλη τη μέρα')
    tell(canvas, { type: 'ready' })
    const commands = sent.mock.calls.map(([command]) => command)
    expect(commands.filter(command => command.type === 'documents').at(-1).documents['template:home'].draft.sections.hero.settings.heading).toBe('Ενέργεια')
    expect(commands.filter(command => command.type === 'changed').at(-1).nodes).toEqual(['hero'])
    expect(wrapper.text()).toContain(componentTexts(canvasSource, 'Canvas.vue').t('assistantPreview'))

    await button(wrapper, assistantTexts.t('review.keep')).trigger('click')
    await vi.waitFor(() => expect(api.callsTo(`${documentUrl('template:home')}/draft`)).toHaveLength(1))
    expect(useBuilderEditorStore().opened['template:home']!.copy.draft.sections.hero!.settings.heading).toBe('Ενέργεια')
    expect(api.callsTo(`${documentUrl('template:home')}/draft`)[0]!.options.body.assistant).toBe(true)
  })

  it('prints a language badge for each language of a translatable change and none for any other setting', async () => {
    const proposal = (settings: Record<string, unknown>, en?: string) => new Response(
      [
        ['proposal', {
          draft: { ...HOME.draft, sections: { ...HOME.draft.sections, hero: { ...HOME.draft.sections.hero, settings: { ...HOME.draft.sections.hero.settings, ...settings } } } },
          i18n: en ? { en: { hero: { '/heading': en } } } : {},
        }],
        ['done', {}],
      ].map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(''),
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    )
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()
    const rows = () => wrapper.findAll('[aria-label="' + assistantTexts.t('review.group') + '"] li')

    fetchMock.mockImplementationOnce(() => Promise.resolve(proposal({ heading: 'Ενέργεια' }, 'Energy')))
    await button(wrapper, assistantTexts.t('asks.shorter.label')).trigger('click')
    await vi.waitFor(() => expect(rows()).toHaveLength(1))
    expect([...new Set(rows()[0]!.findAll('span').map(item => item.text()).filter(text => text === 'EL' || text === 'EN'))]).toEqual(['EL', 'EN'])

    await button(wrapper, assistantTexts.t('new')).trigger('click')
    await flushPromises()
    fetchMock.mockImplementationOnce(() => Promise.resolve(proposal({ overlayOpacity: 0.4 })))
    await button(wrapper, assistantTexts.t('asks.shorter.label')).trigger('click')
    await vi.waitFor(() => expect(rows()).toHaveLength(1))
    expect(rows()[0]!.text()).toContain('0.4')
    expect(rows()[0]!.findAll('span').map(item => item.text()).filter(text => text === 'EL' || text === 'EN')).toEqual([])
  })

  it('names the page its changes are for once another page is open, offers the way back, and keeps nothing until then', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer()))
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()
    await button(wrapper, assistantTexts.t('asks.shorter.label')).trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain(assistantTexts.t('review.keep')))
    expect(wrapper.text()).not.toContain(assistantTexts.t('elsewhere.title', { page: 'Αρχική σελίδα' }))

    await useRouter().push({ query: { doc: 'page:summer-sale' } })
    await vi.waitFor(() => expect(wrapper.text()).toContain(assistantTexts.t('elsewhere.title', { page: 'Αρχική σελίδα' })))

    const keeps = () => wrapper.findAll('button').filter(item => item.text() === assistantTexts.t('review.keep') || item.text() === assistantTexts.t('review.keepAll'))
    expect(keeps().length).toBeGreaterThan(0)
    expect(keeps().every(item => item.attributes('disabled') !== undefined)).toBe(true)
    await button(wrapper, assistantTexts.t('elsewhere.open', { page: 'Αρχική σελίδα' })).trigger('click')
    await navigated(() => expect(useRoute().query.doc).toBe('template:home'))
    await vi.waitFor(() => {
      expect(keeps().length).toBeGreaterThan(0)
      expect(keeps().every(item => item.attributes('disabled') === undefined)).toBe(true)
    })
  })

  it('shows a move into a new section with its Keep off and the name of what it needs, until the section is kept', async () => {
    const { s1, ...heroParts } = HOME.draft.sections.hero.blocks
    const draft = {
      ...HOME.draft,
      sections: {
        ...HOME.draft.sections,
        hero: { ...HOME.draft.sections.hero, blocks: heroParts, blockOrder: Object.keys(heroParts) },
        extra: { type: 'newsletter_signup@1', settings: {}, blocks: { s1 }, blockOrder: ['s1'] },
      },
      order: [...HOME.draft.order, 'extra'],
    }
    fetchMock.mockImplementation(() => Promise.resolve(new Response(
      ['proposal', 'done'].map(event => `event: ${event}\ndata: ${JSON.stringify(event === 'done' ? {} : { draft, i18n: {} })}\n\n`).join(''),
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    )))
    const wrapper = await openAssistant('/_builder')
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()
    void useBuilderAssistantStore().ask('Μετακίνηση', { documentKey: 'template:home', nodeId: null })
    await vi.waitFor(() => expect(wrapper.text()).toContain(assistantTexts.t('review.needs', { name: 'Εγγραφή στο newsletter' })))

    const keeps = () => wrapper.findAll('li button').filter(item => item.text() === assistantTexts.t('review.keep'))
    expect(keeps().map(item => item.attributes('disabled') !== undefined)).toEqual([false, true])

    await keeps()[0]!.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).not.toContain(assistantTexts.t('review.needs', { name: 'Εγγραφή στο newsletter' })))
    await vi.waitFor(() => expect(keeps().map(item => item.attributes('disabled') !== undefined)).toEqual([false]))
  })

  it('marks the section the assistant works on, in the outline, the settings and the top bar, and stops on request', async () => {
    let finish: (response: Response) => void = () => undefined
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => {
      finish = resolve
    }))
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()

    void useBuilderAssistantStore().ask('Πιο σύντομο', { documentKey: 'template:home', nodeId: 'hero' })
    await flushPromises()

    expect(wrapper.findAll('[role="treeitem"]').find(item => item.text().includes('Κεντρικό banner'))!.text()).toContain('Βοηθός')
    expect(wrapper.find('[role="img"][aria-label="Ο βοηθός δουλεύει στη σελίδα"]').exists()).toBe(true)
    expect(useBuilderAssistantStore().working).toMatchObject({ nodeId: 'hero' })
    finish(answer())
    await vi.waitFor(() => expect(useBuilderAssistantStore().status).toBe('idle'))
    await flushPromises()
    expect(wrapper.find('[role="img"][aria-label="Ο βοηθός δουλεύει στη σελίδα"]').exists()).toBe(false)
  })

  it('turns a result out of date when the section is changed meanwhile, and offers to ask again on the current one', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(answer()))
    const wrapper = await openAssistant()
    await button(wrapper, 'Βοηθός').trigger('click')
    await flushPromises()
    await button(wrapper, assistantTexts.t('asks.shorter.label')).trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain(assistantTexts.t('review.keep')))

    const editor = useBuilderEditorStore()
    editor.change('template:home', setNodeSetting(editor.opened['template:home']!.copy, 'hero', 'heading', 'Δικός μου'))
    await flushPromises()

    expect(wrapper.text()).toContain(assistantTexts.t('stale.title'))
    expect(button(wrapper, assistantTexts.t('review.keep'))).toBeUndefined()
    await button(wrapper, assistantTexts.t('stale.retry')).trigger('click')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(JSON.parse(String(fetchMock.mock.calls[1]![1]!.body)).document.draft.sections.hero.settings.heading).toBe('Δικός μου')
  })

  function tell(source: MessagePort, data: Record<string, unknown>) {
    window.dispatchEvent(new MessageEvent('message', { data: { channel: BUILDER_CANVAS_CHANNEL, ...data }, source, origin: window.location.origin }))
  }
})
