import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { startBuilderCanvas } from '~/builder/canvas/bridge'
import { failWith } from '~~/test/helpers/api'

/**
 * The canvas's half of the preview, in a page framed by the editor: it draws
 * what its parent sends through `POST /api/builder/preview`, and never lets
 * the page it shows navigate or send a form. The parent stands in as a
 * message port, a real source a message can name.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const COPY = { draft: { sections: {}, order: [] }, i18n: {} }
const ANSWER: BuilderPreviewResponse = { pages: { 'template:home': { sections: [] } }, navigation: { header: [] } }

let parent: MessagePort
let tells: ReturnType<typeof vi.fn<MessagePort['postMessage']>>
let preview: Ref<BuilderPreviewResponse | null>
let selection: Ref<{ node: string } | null>
let stop: () => void

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  parent = new MessageChannel().port1
  tells = vi.fn<MessagePort['postMessage']>()
  vi.spyOn(parent, 'postMessage').mockImplementation(tells)
  Object.defineProperty(window, 'parent', { value: parent, configurable: true })
  api.routes({ '/api/builder/preview': ANSWER })
  // happy-dom lays nothing out, so nothing is under a pointer.
  document.elementsFromPoint = () => []
  preview = ref(null)
  selection = ref(null)
  stop = startBuilderCanvas(useNuxtApp(), preview, selection, 'volt')
})

afterEach(() => {
  stop()
  Reflect.deleteProperty(window, 'parent')
  Reflect.deleteProperty(document, 'elementsFromPoint')
  document.body.replaceChildren()
  vi.useRealTimers()
})

/** What the canvas said about itself: ready, drawn, failed (the boxes it reports on every draw are their own cases). */
const told = () => tells.mock.calls.map(([event]) => event.type).filter(type => type !== 'boxes')

function send(data: unknown, from: { source?: MessageEventSource, origin?: string } = {}) {
  window.dispatchEvent(new MessageEvent('message', { data, source: from.source ?? parent, origin: from.origin ?? window.location.origin }))
}

const documents = (copies: Record<string, unknown> = { 'template:home': COPY }) => ({ channel: BUILDER_CANVAS_CHANNEL, type: 'documents', documents: copies })

async function settle() {
  await vi.advanceTimersByTimeAsync(BUILDER_CANVAS_PREVIEW_DELAY_MS)
  await flushPromises()
}

describe('the canvas bridge', () => {
  it('draws the page with the theme being edited, compiled from settings the schema takes, over the store theme', () => {
    const theme = themeDefaultsFor('volt')
    theme.colors.light.accent = '#b3694b'

    send({ channel: BUILDER_CANVAS_CHANNEL, type: 'theme', settings: theme })

    const style = document.head.querySelector('style[data-builder-theme]')
    expect(style?.textContent).toBe(themeCss(theme, 'volt'))
    expect(document.head.lastElementChild).toBe(style)
  })

  it('takes no theme the schema refuses, and leaves no stylesheet behind when it stops', () => {
    send({ channel: BUILDER_CANVAS_CHANNEL, type: 'theme', settings: { colors: '} body { display: none' } })
    expect(document.head.querySelector('style[data-builder-theme]')).toBeNull()

    send({ channel: BUILDER_CANVAS_CHANNEL, type: 'theme', settings: themeDefaultsFor('volt') })
    stop()
    expect(document.head.querySelector('style[data-builder-theme]')).toBeNull()
    stop = startBuilderCanvas(useNuxtApp(), preview, selection, 'volt')
  })

  it('tells its parent it listens, on its own origin', () => {
    expect(tells).toHaveBeenCalledWith({ channel: BUILDER_CANVAS_CHANNEL, type: 'ready' }, window.location.origin)
  })

  it('draws a preview the editor asked for itself, without asking', async () => {
    send({ channel: BUILDER_CANVAS_CHANNEL, type: 'preview', preview: ANSWER })
    await flushPromises()

    expect(preview.value).toEqual(ANSWER)
    expect(told()).toEqual(['ready', 'drawn'])
    expect(api.callsTo('/api/builder/preview')).toEqual([])
    send({ channel: BUILDER_CANVAS_CHANNEL, type: 'preview', preview: 'nothing' })
    await flushPromises()
    expect(preview.value).toEqual(ANSWER)
  })

  it('draws the copies it is sent, and says so', async () => {
    send(documents())
    await settle()

    expect(api.callsTo('/api/builder/preview')).toHaveLength(1)
    expect(api.callsTo('/api/builder/preview')[0]!.options).toMatchObject({ method: 'POST', body: { documents: { 'template:home': COPY } } })
    expect(preview.value).toEqual(ANSWER)
    expect(told()).toEqual(['ready', 'drawn'])
  })

  it('hands on the drawings its pages and menus brought, before it draws them', async () => {
    const [cake, pizza] = ['<path d="M1h2"/>', '<path d="M3h4"/>'].map(body => ({ body, width: 24, height: 24 }))
    api.routes({ '/api/builder/preview': {
      pages: { 'template:home': { sections: [], icons: { 'lucide:cake': cake } } },
      navigation: { icons: { 'lucide:pizza': pizza } },
    } })
    let held: unknown
    const stopWatching = watch(preview, () => {
      held = { ...useNuxtApp().payload.data }
    }, { flush: 'sync' })

    send(documents())
    await settle()
    stopWatching()

    expect(held).toMatchObject({ 'lucide:cake': cake, 'lucide:pizza': pizza })
  })

  it.each([
    ['of the page', { ...ANSWER, pages: { 'template:home': { sections: [], readFailed: true as const } } }, true],
    ['around the header or the footer', { ...ANSWER, navigation: { readFailed: true as const } }, true],
    ['anywhere: none', ANSWER, false],
  ])('says whether it drew the copies without what a section shows, %s', async (_case, answer, readFailed) => {
    api.routes({ '/api/builder/preview': answer })

    send(documents())
    await settle()

    expect(tells.mock.calls.map(([event]) => event).filter(({ type }) => type === 'drawn')).toEqual([{ channel: BUILDER_CANVAS_CHANNEL, type: 'drawn', readFailed }])
  })

  it('asks once for a burst of changes, with the last of them', async () => {
    send(documents({ 'template:home': COPY }))
    send(documents({ 'template:home': COPY, 'group:header': COPY }))
    await settle()

    expect(api.callsTo('/api/builder/preview')).toHaveLength(1)
    expect(Object.keys(api.callsTo('/api/builder/preview')[0]!.options.body.documents)).toEqual(['template:home', 'group:header'])
  })

  it.each([
    ['another window', () => send(documents(), { source: window })],
    ['another origin', () => send(documents(), { origin: 'https://evil.example' })],
    ['another channel', () => send({ ...documents(), channel: 'other' })],
    ['something that is not a command', () => send({ channel: BUILDER_CANVAS_CHANNEL, type: 'documents', documents: { nope: COPY } })],
  ])('ignores a message from %s', async (_case, deliver) => {
    deliver()
    await settle()

    expect(api.callsTo('/api/builder/preview')).toHaveLength(0)
  })

  it('keeps what it drew when a preview fails, and says so', async () => {
    send(documents())
    await settle()
    api.routes({ '/api/builder/preview': failWith(502) })

    send(documents())
    await settle()

    expect(preview.value).toEqual(ANSWER)
    expect(told()).toEqual(['ready', 'drawn', 'failed'])
  })

  it('drops an answer a later request overtook', async () => {
    let first!: (value: BuilderPreviewResponse) => void
    const late: BuilderPreviewResponse = { pages: {}, navigation: { footer: [] } }
    api.routes({
      '/api/builder/preview': () => new Promise<BuilderPreviewResponse>((resolve) => {
        first = resolve
      }),
    })
    send(documents())
    await settle()
    api.routes({ '/api/builder/preview': late })
    send(documents())
    await settle()

    first(ANSWER)
    await flushPromises()

    expect(preview.value).toEqual(late)
  })

  it('never follows a link: one of the store asks the editor to open it, another goes nowhere', () => {
    document.body.innerHTML = '<a id="in" href="/about"><span>About</span></a><a id="out" href="https://elsewhere.example/x">X</a>'
    const inside = new MouseEvent('click', { bubbles: true, cancelable: true })
    const outside = new MouseEvent('click', { bubbles: true, cancelable: true })

    document.querySelector('#in span')!.dispatchEvent(inside)
    document.querySelector('#out')!.dispatchEvent(outside)

    expect(inside.defaultPrevented).toBe(true)
    expect(outside.defaultPrevented).toBe(true)
    expect(tells.mock.calls.map(([event]) => event).filter(event => event.type === 'navigate')).toEqual([
      { channel: BUILDER_CANVAS_CHANNEL, type: 'navigate', path: '/about' },
    ])
  })

  it('tells the editor to open the assistant on Ctrl+K and Cmd+K, which it answers instead of the store\'s search', () => {
    const control = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })
    const command = new KeyboardEvent('keydown', { key: 'K', metaKey: true, bubbles: true, cancelable: true })
    const plain = new KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true })

    for (const event of [control, command, plain]) document.dispatchEvent(event)

    expect(told().filter(type => type === 'assistant')).toHaveLength(2)
    expect([control.defaultPrevented, command.defaultPrevented, plain.defaultPrevented]).toEqual([true, true, false])
  })

  describe('sections', () => {
    /** Each section as the renderer marks it on the canvas, with the box its contents take. */
    function drawSections(boxes: Record<string, DOMRect>) {
      document.body.innerHTML = Object.keys(boxes)
        .map(id => `<div ${BUILDER_CANVAS_NODE_ATTRIBUTE}="${id}" class="contents"><section><a href="/about">More</a></section></div>`)
        .join('')
      vi.spyOn(Range.prototype, 'getBoundingClientRect').mockImplementation(function (this: Range) {
        const id = (this.startContainer as Element).getAttribute?.(BUILDER_CANVAS_NODE_ATTRIBUTE)
        return id && boxes[id] ? boxes[id] : new DOMRect()
      })
    }
    const boxesTold = () => tells.mock.calls.map(([event]) => event).filter(event => event.type === 'boxes')

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('picks a section that is clicked, and follows none of its links', () => {
      drawSections({ hero: new DOMRect(0, 0, 800, 400) })
      const click = new MouseEvent('click', { bubbles: true, cancelable: true })

      document.querySelector('a')!.dispatchEvent(click)

      expect(click.defaultPrevented).toBe(true)
      const sent = tells.mock.calls.map(([event]) => event)
      expect(sent).toContainEqual({ channel: BUILDER_CANVAS_CHANNEL, type: 'pick', node: 'hero' })
      expect(sent.some(event => event.type === 'navigate')).toBe(false)
    })

    it('says where the selected section is, once it is told which', async () => {
      drawSections({ hero: new DOMRect(0, 0, 800, 400), grid: new DOMRect(0, 400, 800, 300) })

      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'grid', answersPress: false })

      await vi.waitFor(() => expect(boxesTold().at(-1)).toEqual({
        channel: BUILDER_CANVAS_CHANNEL,
        type: 'boxes',
        hover: null,
        selected: { node: 'grid', x: 0, y: 400, width: 800, height: 300 },
        changed: [],
        closes: [],
        pressed: null,
      }))
    })

    it('says where the closing button of an open window is', async () => {
      drawSections({ hero: new DOMRect(0, 0, 800, 400) })
      const close = document.querySelector('a')!
      close.setAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE, 'window-trigger')
      close.setAttribute(BUILDER_CANVAS_CLOSE_ATTRIBUTE, '')
      vi.spyOn(close, 'getBoundingClientRect').mockReturnValue(new DOMRect(740, 20, 32, 32))

      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'hero', answersPress: false })

      await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ closes: [{ node: 'window-trigger', x: 740, y: 20, width: 32, height: 32 }] }))
    })

    // A static part (a hero's button) marks its own element inside its
    // section's mark: the innermost mark is picked, and outlined by its own box.
    it('picks a static part before its section, and outlines its own box', async () => {
      drawSections({ hero: new DOMRect(0, 0, 800, 400) })
      const part = document.querySelector('a')!
      part.setAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE, 'hero-primaryButton')
      vi.spyOn(part, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 300, 160, 48))

      part.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'hero-primaryButton', answersPress: false })

      expect(tells.mock.calls.map(([event]) => event)).toContainEqual({ channel: BUILDER_CANVAS_CHANNEL, type: 'pick', node: 'hero-primaryButton' })
      await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ selected: { node: 'hero-primaryButton', x: 40, y: 300, width: 160, height: 48 } }))
    })

    // A Nuxt UI list that draws its own items (an accordion) cannot take an
    // attribute on one: the list says its items' nodes, in order, and each
    // child is the node at its position.
    describe('the items of a Nuxt UI list', () => {
      function drawList() {
        drawSections({ faq: new DOMRect(0, 0, 800, 400) })
        document.querySelector('section')!.innerHTML = `<div ${BUILDER_CANVAS_ITEMS_ATTRIBUTE}="q1 q2"><div><button>One</button></div><div><button>Two</button></div></div>`
        const second = document.querySelectorAll('[data-builder-items] > div')[1]!
        vi.spyOn(second, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 200, 700, 80))
        return second
      }

      it('picks the item that is clicked, in the item\'s own place and not its neighbour\'s', () => {
        const second = drawList()
        const click = new MouseEvent('click', { bubbles: true, cancelable: true })

        second.querySelector('button')!.dispatchEvent(click)

        expect(click.defaultPrevented).toBe(true)
        expect(tells.mock.calls.map(([event]) => event)).toContainEqual({ channel: BUILDER_CANVAS_CHANNEL, type: 'pick', node: 'q2' })
      })

      it('picks the section from the list\'s own space, which is no item', () => {
        drawList()

        document.querySelector('[data-builder-items]')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

        expect(tells.mock.calls.map(([event]) => event)).toContainEqual({ channel: BUILDER_CANVAS_CHANNEL, type: 'pick', node: 'faq' })
      })

      it('outlines the item at the node\'s position', async () => {
        drawList()

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'q2', answersPress: false })

        await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ selected: { node: 'q2', x: 10, y: 200, width: 700, height: 80 } }))
      })
    })

    it('says where the sections the assistant changed are, and none once they are not', async () => {
      drawSections({ hero: new DOMRect(0, 0, 800, 400), grid: new DOMRect(0, 400, 800, 300) })

      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'changed', nodes: ['grid', 'gone'] })

      await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ changed: [{ node: 'grid', x: 0, y: 400, width: 800, height: 300 }] }))
      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'changed', nodes: [] })
      await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ changed: [] }))
    })

    it('keeps which node is picked, for what opens the one of its parts that holds it', () => {
      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'tab-2', answersPress: false })
      const first = selection.value
      expect(first).toEqual({ node: 'tab-2' })
      // The same one picked again is a pick too: what holds it may have closed.
      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'tab-2', answersPress: false })
      expect(selection.value).toEqual(first)
      expect(selection.value).not.toBe(first)
      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: null, answersPress: false })
      expect(selection.value).toBeNull()
    })

    it('says where the section under the pointer is, apart from the selected one', async () => {
      drawSections({ hero: new DOMRect(0, 0, 800, 400), grid: new DOMRect(0, 400, 800, 300) })
      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'grid', answersPress: false })

      document.querySelector('[data-builder-node="hero"] section')!.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))

      await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ hover: { node: 'hero' }, selected: { node: 'grid' } }))
    })

    describe('bringing the selection into view', () => {
      /** The store's header, pinned to the top of the viewport and `height` tall, wherever the canvas looks for it. */
      function pinHeader(height: number) {
        const header = document.createElement('header')
        header.style.position = 'sticky'
        document.body.prepend(header)
        vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, window.innerWidth, height))
        vi.spyOn(document, 'elementFromPoint').mockReturnValue(header)
      }

      it.each([450, 1600])('reveals a mark at %i inside its scrolling window and leaves the page still', async (y) => {
        drawSections({ faq: new DOMRect(0, y, 400, 40) })
        const body = document.createElement('div')
        body.style.overflowY = 'auto'
        document.body.append(body)
        body.append(document.querySelector(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)!)
        Object.defineProperties(body, { clientHeight: { value: 200 }, scrollHeight: { value: 2000 } })
        vi.spyOn(body, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 200, 400, 200))
        const inside = vi.spyOn(body, 'scrollTo').mockImplementation(() => {})
        const page = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: false })
        await nextTick()

        expect(inside.mock.calls).toEqual([[{ top: y - 200, behavior: 'smooth' }]])
        expect(page).not.toHaveBeenCalled()
      })

      it('scrolls the canvas so a section out of view starts just under the store\'s pinned header', async () => {
        drawSections({ faq: new DOMRect(0, 2400, 800, 300) })
        pinHeader(96)
        const scrolled = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: false })
        await nextTick()

        expect(scrolled).toHaveBeenCalledWith({ top: window.scrollY + 2400 - 96, behavior: 'smooth' })
      })

      it('counts a section hidden under the pinned header as out of view', async () => {
        drawSections({ faq: new DOMRect(0, 10, 800, 60) })
        pinHeader(96)
        const scrolled = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: false })
        await nextTick()

        expect(scrolled).toHaveBeenCalledWith({ top: window.scrollY + 10 - 96, behavior: 'smooth' })
      })

      it('leaves the canvas where it is when some of the section shows below the header', async () => {
        drawSections({ faq: new DOMRect(0, 40, 800, 600) })
        pinHeader(96)
        const scrolled = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: false })
        await nextTick()

        expect(scrolled).not.toHaveBeenCalled()
      })

      it.each([
        ['a small one of which less than half shows', -20, 60, true],
        ['a small one of which half shows', -30, 60, false],
        ['a tall one of which a little shows', -20, 5000, false],
      ])('brings into view, or leaves, %s at the bottom', async (_, below, height, scrolls) => {
        drawSections({ faq: new DOMRect(0, window.innerHeight + below, 800, height) })
        pinHeader(96)
        const scrolled = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: false })
        await nextTick()

        expect(scrolled.mock.calls).toEqual(scrolls ? [[{ top: window.scrollY + window.innerHeight + below - 96, behavior: 'smooth' }]] : [])
      })

      /** A section less than half in view at the foot, its link clicked, by a press or, with `detail` 0, by a key. */
      function pressAtTheFoot(detail = 1) {
        const top = window.innerHeight - 20
        drawSections({ faq: new DOMRect(0, top, 800, 60), grid: new DOMRect(0, 2400, 800, 300) })
        const link = document.querySelector('a')!
        vi.spyOn(link, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, top, 100, 20))
        const scrolled = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: detail && 60, clientY: detail && top + 12, detail }))
        return { top, scrolled }
      }

      // The second press of a double click is where the first was: the pick must not take it from there.
      it('leaves what was pressed under the pointer as the press is answered, and says where that is', async () => {
        const { top, scrolled } = pressAtTheFoot()

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: true })
        await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ pressed: { node: 'faq', x: 60 - BUILDER_CANVAS_PRESS_SIZE / 2, y: top + 12 - BUILDER_CANVAS_PRESS_SIZE / 2, width: BUILDER_CANVAS_PRESS_SIZE, height: BUILDER_CANVAS_PRESS_SIZE } }))

        expect(scrolled).not.toHaveBeenCalled()
      })

      it.each(['faq', 'grid'])('shows %s when it is selected elsewhere after a press, the pressed one too, and forgets the place', async (node) => {
        const { top, scrolled } = pressAtTheFoot()
        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: true })
        await nextTick()

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node, answersPress: false })

        await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ selected: { node }, pressed: null }))
        expect(scrolled.mock.calls).toEqual([[{ top: window.scrollY + (node === 'faq' ? top : 2400), behavior: 'smooth' }]])
      })

      it('shows what was picked with the keyboard, whose click names no place', async () => {
        const { top, scrolled } = pressAtTheFoot(0)

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: true })

        await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ selected: { node: 'faq' }, pressed: null }))
        expect(scrolled.mock.calls).toEqual([[{ top: window.scrollY + top, behavior: 'smooth' }]])
      })

      it('shows the selection again as the page is redrawn', async () => {
        const { top, scrolled } = pressAtTheFoot()
        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: true })
        send(documents())
        await settle()

        expect(scrolled.mock.calls).toEqual([[{ top: window.scrollY + top, behavior: 'smooth' }]])
      })

      it('stops where it is at a press, and only while it was on its way', async () => {
        drawSections({ faq: new DOMRect(0, 2400, 800, 300) })
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
        const stopped = vi.spyOn(document.documentElement, 'scrollTo').mockImplementation(() => {})
        const pressDown = () => document.querySelector('a')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        pressDown()
        expect(stopped).not.toHaveBeenCalled()

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: false })
        await nextTick()
        vi.spyOn(document.documentElement, 'scrollTop', 'get').mockReturnValue(700)
        pressDown()
        pressDown()

        expect(stopped.mock.calls).toEqual([[{ top: 700, behavior: 'instant' }]])
      })

      it('goes there at once for who asks for less motion', async () => {
        drawSections({ faq: new DOMRect(0, 2400, 800, 300) })
        vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ matches: query === '(prefers-reduced-motion: reduce)' }) as MediaQueryList)
        const scrolled = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: false })
        await nextTick()

        expect(scrolled.mock.calls).toEqual([[{ top: window.scrollY + 2400, behavior: 'instant' }]])
      })

      it('takes nothing that reaches past half the viewport for a header', async () => {
        drawSections({ faq: new DOMRect(0, 2400, 800, 300) })
        pinHeader(window.innerHeight)
        const scrolled = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'faq', answersPress: false })
        await nextTick()

        expect(scrolled).toHaveBeenCalledWith({ top: window.scrollY + 2400, behavior: 'smooth' })
      })
    })

    it('reports a section that overflows sideways only as wide as the frame shows it', async () => {
      drawSections({ row: new DOMRect(-40, 100, window.innerWidth + 200, 80) })

      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'row', answersPress: false })

      await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ selected: { node: 'row', x: 0, y: 100, width: window.innerWidth, height: 80 } }))
    })

    it('says a section in no view, or drawn empty, is nowhere', async () => {
      drawSections({ hero: new DOMRect(0, 0, 0, 0) })

      send({ channel: BUILDER_CANVAS_CHANNEL, type: 'select', node: 'hero', answersPress: false })

      await vi.waitFor(() => expect(boxesTold().at(-1)).toMatchObject({ selected: null }))
    })
  })

  it('never sends a form', () => {
    document.body.innerHTML = '<form id="f" action="/api/newsletter"><button>Go</button></form>'
    const submit = new SubmitEvent('submit', { bubbles: true, cancelable: true })

    document.querySelector('#f')!.dispatchEvent(submit)

    expect(submit.defaultPrevented).toBe(true)
  })

  it('stops listening when stopped', async () => {
    stop()
    send(documents())
    await settle()

    expect(api.callsTo('/api/builder/preview')).toHaveLength(0)
  })
})
