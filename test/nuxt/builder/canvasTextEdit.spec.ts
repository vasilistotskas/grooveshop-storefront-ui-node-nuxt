import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { startBuilderCanvas } from '~/builder/canvas/bridge'
import { makeBuilderPage, makeBuilderSection } from '~~/test/fixtures/builderPage'
import { failWith } from '~~/test/helpers/api'

/**
 * A text typed over on the canvas (`app/builder/canvas/textEdit.ts`, through
 * the bridge): what is typed over is what the editor says is stored, it is
 * sent at a pause and at the end, and the page is not redrawn under it. What
 * only a browser does (the cursor, a real paste, the layout) is in
 * `test/browser/typedOver.spec.ts`.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

/** What the canvas is to draw, told from another by the id of its one section. */
const answer = (id: string): BuilderPreviewResponse => ({ pages: { 'template:home': makeBuilderPage({ sections: [makeBuilderSection({ id })] }) }, navigation: { header: [] } })
const COPY = { draft: { sections: {}, order: [] }, i18n: {} }
const DOCUMENTS = { channel: BUILDER_CANVAS_CHANNEL, type: 'documents', documents: { 'template:home': COPY } }

let parent: MessagePort
let tells: ReturnType<typeof vi.fn<MessagePort['postMessage']>>
let preview: Ref<BuilderPreviewResponse | null>
let stop: () => void

const PAGE = `
  <div data-builder-node="hero">
    <h1 data-builder-text="/heading">Καλημέρα <span data-builder-text="/headingAccent">κόσμε</span></h1>
    <p data-builder-text="/body">Ένα</p><p data-builder-text="/body">Δύο <strong>τρία</strong></p>
    <a href="/products" data-builder-node="hero-primaryButton"><span data-builder-text="/label">Δείτε τα προϊόντα</span></a>
    <input type="email">
  </div>
  <div data-builder-node="grid"><h2 data-builder-text="/heading">Νέα</h2></div>`

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  parent = new MessageChannel().port1
  tells = vi.fn<MessagePort['postMessage']>()
  vi.spyOn(parent, 'postMessage').mockImplementation(tells)
  Object.defineProperty(window, 'parent', { value: parent, configurable: true })
  // happy-dom lays nothing out: every element has a box, and a pointer is over what a test presses.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20))
  document.elementsFromPoint = () => under
  api.routes({ '/api/builder/preview': answer('drawn') })
  preview = ref(null)
  document.body.innerHTML = PAGE
  stop = startBuilderCanvas(useNuxtApp(), preview, ref(null), 'volt')
  tells.mockClear()
})

afterEach(() => {
  stop()
  Reflect.deleteProperty(window, 'parent')
  Reflect.deleteProperty(document, 'elementsFromPoint')
  document.body.replaceChildren()
  vi.useRealTimers()
})

let under: Element[] = []
const send = (data: unknown) => window.dispatchEvent(new MessageEvent('message', { data, origin: window.location.origin, source: parent }))
const command = (type: string, more: Record<string, unknown>) => send({ channel: BUILDER_CANVAS_CHANNEL, type, ...more })
/** What the canvas said, but for where things are drawn. */
const said = () => tells.mock.calls.map(([{ channel: _, ...event }]) => event).filter(({ type }) => type !== 'boxes')
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!
const box = () => find('[data-builder-edited]')

/** What a browser says of the `detail`-th press in a row at one place, on what stands there. */
function pressOn(target: Element, detail: number, type: 'click' | 'dblclick' = 'click', covered = [target]) {
  under = covered
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 5, clientY: 5, detail })
  target.dispatchEvent(event)
  return event
}
/** Presses once, or twice with `second` under the pointer by then. */
function press(selector: string, type: 'click' | 'dblclick' = 'dblclick', second = find(selector)) {
  const event = pressOn(find(selector), 1)
  if (type === 'click') return event
  pressOn(second, 2)
  return pressOn(second, 2, 'dblclick')
}
function key(name: string, on: Element = box(), more: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more })
  on.dispatchEvent(event)
  return event
}
/** What a browser does with a key: the text changes, and says so. */
function type(text: string) {
  box().textContent = text
  box().dispatchEvent(new InputEvent('input', { bubbles: true }))
}
/** Puts text in, over what is selected (`from`–`to`), as a paste or a key asks to: Chromium names no range of its own, a corrected word is `named`. */
function insert(data: string, { from = box().textContent!.length, to = from, inputType = 'insertFromPaste', named }: { from?: number, to?: number, inputType?: string, named?: [number, number] } = {}) {
  const event = new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType, data })
  const node = box().firstChild ?? box()
  getSelection()!.setBaseAndExtent(node, from, node, to)
  Object.defineProperty(event, 'getTargetRanges', { value: () => named ? [{ startContainer: node, startOffset: named[0], endContainer: node, endOffset: named[1] }] : [] })
  box().dispatchEvent(event)
  return event
}
/** Composes `data` over `from`–`to` of the box, as an accent or a dead key does: the cursor is left after it. */
function compose(data: string, from: number, to = from) {
  const value = box().textContent!
  box().dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
  box().textContent = value.slice(0, from) + data + value.slice(to)
  getSelection()!.setBaseAndExtent(box().firstChild!, from + data.length, box().firstChild!, from + data.length)
  const event = new CompositionEvent('compositionend', { bubbles: true })
  // happy-dom's event leaves out what was composed.
  Object.defineProperty(event, 'data', { value: data })
  box().dispatchEvent(event)
}
/** Where the cursor is, in characters of the box. */
const cursor = () => {
  const { startContainer, startOffset, collapsed } = getSelection()!.getRangeAt(0)
  return collapsed && startContainer === box().firstChild ? startOffset : undefined
}
const rest = async () => {
  await vi.advanceTimersByTimeAsync(BUILDER_CANVAS_EDIT_PAUSE_MS)
  await flushPromises()
}
const settle = async () => {
  await vi.advanceTimersByTimeAsync(BUILDER_CANVAS_PREVIEW_DELAY_MS)
  await flushPromises()
}

const HEADING = { node: 'hero', pointer: '/heading' }
const given = { value: 'Καλημέρα', maxLength: 20, multiline: false, name: 'Επεξεργασία κειμένου: Επικεφαλίδα' }
/** Types over a text: pressed twice, and given by the editor. */
function typeOver(selector = '[data-builder-node=hero] h1', text: Record<string, unknown> = HEADING, more: Record<string, unknown> = {}) {
  press(selector)
  command('text', { text: { ...text, ...given, ...more } })
  tells.mockClear()
}

describe('a text pressed twice', () => {
  it('asks the editor what is stored, and is left as it is until the editor gives it', () => {
    press('[data-builder-node=hero] h1')

    // One double click picks once.
    expect(said()).toEqual([{ type: 'pick', node: 'hero' }, { type: 'editing', ...HEADING, state: 'begin' }])
    expect(box()).toBeNull()
    expect(document.body.innerHTML).toBe(PAGE)
  })

  it('is typed over as plain text, named, with the words marked apart left beside it', () => {
    typeOver()

    expect(box().contentEditable).toBe('plaintext-only')
    expect(box().textContent).toBe('Καλημέρα')
    expect(['role', 'aria-label', 'aria-multiline', 'aria-placeholder'].map(name => box().getAttribute(name))).toEqual(['textbox', given.name, 'false', null])
    expect(document.activeElement).toBe(box())
    expect(find('h1').textContent).toBe('Καλημέρακόσμε')
  })

  it('starts from what is stored and not from what is drawn: empty, with the drawn words as a hint', () => {
    typeOver('[data-builder-text="/label"]', { node: 'hero-primaryButton', pointer: '/label' }, { value: '' })

    expect(box().textContent).toBe('')
    expect(box().getAttribute('aria-placeholder')).toBe('Δείτε τα προϊόντα')
  })

  it('is one text where the page draws it as several paragraphs, and those come back', async () => {
    typeOver('p:nth-of-type(2)', { node: 'hero', pointer: '/body' }, { value: 'Ένα\n\nΔύο τρία', multiline: true })

    expect(box().textContent).toBe('Ένα\n\nΔύο τρία')
    expect(box().parentElement).toBe(find('p:nth-of-type(2)'))
    expect(find('p:nth-of-type(1)').style.display).toBe('none')

    key('Escape')
    expect(find('p:nth-of-type(1)').style.display).toBe('')
    expect(find('p:nth-of-type(2)').innerHTML).toBe('Δύο <strong>τρία</strong>')
  })

  it('is typed over once, however often it was asked for before the editor answered', () => {
    press('[data-builder-node=hero] h1')
    press('[data-builder-node=hero] h1')
    tells.mockClear()
    command('text', { text: { ...HEADING, ...given } })
    type('Καλησπέρα')
    command('text', { text: { ...HEADING, ...given } })

    expect(box().textContent).toBe('Καλησπέρα')
    expect(said()).toEqual([])
  })

  it('is the last one asked for: an answer to another before it opens nothing and ends nothing', () => {
    press('[data-builder-node=hero] h1')
    press('[data-builder-node=grid] h2')
    tells.mockClear()

    command('text', { text: { ...HEADING, ...given } })
    expect(box()).toBeNull()
    command('text', { text: { node: 'grid', pointer: '/heading', ...given, value: 'Νέα' } })
    expect(box().closest('[data-builder-node]')!.getAttribute('data-builder-node')).toBe('grid')
    expect(said()).toEqual([])
  })

  it('is let go when the page has taken it away before the editor answered', () => {
    press('[data-builder-node=hero] h1')
    tells.mockClear()
    find('h1').remove()
    command('text', { text: { ...HEADING, ...given } })

    expect(box()).toBeNull()
    expect(said()).toEqual([{ type: 'editing', ...HEADING, state: 'cancel' }])
  })

  it('stays open while the Enter that opened it is held, and takes no line of it', () => {
    command('select', { node: 'hero', answersPress: false })
    tells.mockClear()
    key('Enter', document.body)
    expect(key('Enter', document.body, { repeat: true }).defaultPrevented).toBe(true)
    expect(said()).toEqual([{ type: 'editing', ...HEADING, state: 'begin' }])
    command('text', { text: { ...HEADING, ...given } })
    key('Enter', box(), { repeat: true })
    expect(box()).not.toBeNull()

    key('Enter')
    expect(box()).toBeNull()
    typeOver('p', { node: 'hero', pointer: '/body' }, { value: 'Ένα', multiline: true })
    expect(key('Enter', box(), { repeat: true }).defaultPrevented).toBe(true)
    expect(key('Enter').defaultPrevented).toBe(false)
    expect(key('Enter', box(), { repeat: true }).defaultPrevented).toBe(false)
  })

  it('opens in the panel where the browser cannot take plain text alone', () => {
    vi.spyOn(HTMLElement.prototype, 'contentEditable', 'set').mockImplementation(() => {
      throw new SyntaxError('not a value')
    })
    press('[data-builder-node=hero] h1')

    expect(said()).toEqual([{ type: 'pick', node: 'hero' }, { type: 'editing', ...HEADING, state: 'panel' }])
  })

  it('is no mark\'s, nothing: a press beside a text asks for nothing', () => {
    press('input')

    expect(said()).toEqual([{ type: 'pick', node: 'hero' }])
  })

  it.each(['<img src="/x.png" alt="" data-builder-text="/heading">', '<input data-builder-text="/heading">'])('is none in an element that holds no words, whatever is marked: %s', (marked) => {
    find('[data-builder-node=grid]').insertAdjacentHTML('beforeend', marked)
    command('select', { node: 'grid', answersPress: false })
    tells.mockClear()
    press('[data-builder-node=grid] > :last-child')

    expect(said()).toEqual([{ type: 'pick', node: 'grid' }])
    find('[data-builder-node=grid] h2').remove()
    key('Enter', document.body)
    expect(said()).toEqual([{ type: 'pick', node: 'grid' }])
  })

  it('is found under a link that covers it', () => {
    const cover = find('a')
    vi.mocked(Element.prototype.getClientRects).mockImplementation(function (this: Element) {
      return [this.closest('a') ? new DOMRect(500, 500, 10, 10) : new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList
    })
    const covered = [cover, find('[data-builder-node=grid] h2')]
    pressOn(cover, 1, 'click', covered)
    pressOn(cover, 2, 'click', covered)
    pressOn(cover, 2, 'dblclick', covered)

    expect(said()).toEqual([{ type: 'pick', node: 'hero-primaryButton' }, { type: 'editing', node: 'grid', pointer: '/heading', state: 'begin' }])
  })

  // What the first press picks may open one thing and shut another above it.
  it('is the one of the first press, whatever is under the second', () => {
    press('[data-builder-node=hero] h1', 'dblclick', find('[data-builder-node=grid] h2'))
    expect(said()).toEqual([{ type: 'pick', node: 'hero' }, { type: 'editing', ...HEADING, state: 'begin' }])

    tells.mockClear()
    press('input', 'dblclick', find('[data-builder-node=grid] h2'))
    expect(said()).toEqual([{ type: 'pick', node: 'hero' }])
  })

  it('is the same text where the page was redrawn between the presses', () => {
    const drawn = find('[data-builder-node=hero] h1')
    pressOn(drawn, 1)
    drawn.replaceWith(drawn.cloneNode(true))
    pressOn(find('[data-builder-node=hero] h1'), 2)
    pressOn(find('[data-builder-node=hero] h1'), 2, 'dblclick')
    command('text', { text: { ...HEADING, ...given } })

    expect(box().closest('h1')).toBe(find('[data-builder-node=hero] h1'))
  })

  it('is none of a page\'s own control over it, which answers every press', () => {
    const control = document.body.appendChild(document.createElement('button'))
    const pressed = vi.fn<() => void>()
    control.addEventListener('click', pressed)
    const covered = [control, find('[data-builder-node=grid] h2')]
    pressOn(find('[data-builder-node=hero] h1'), 1)
    tells.mockClear()
    pressOn(control, 1, 'click', covered)
    pressOn(control, 2, 'click', covered)
    pressOn(control, 2, 'dblclick', covered)

    expect(pressed).toHaveBeenCalledTimes(2)
    expect(said()).toEqual([])
  })
})

describe('Enter on the selected node', () => {
  it('types over the text last pressed in it, else its first', () => {
    press('[data-builder-text="/headingAccent"]', 'click')
    command('select', { node: 'hero', answersPress: false })
    tells.mockClear()
    expect(key('Enter', document.body).defaultPrevented).toBe(true)
    expect(said()).toEqual([{ type: 'editing', node: 'hero', pointer: '/headingAccent', state: 'begin' }])

    command('select', { node: 'grid', answersPress: false })
    tells.mockClear()
    key('Enter', document.body)
    expect(said()).toEqual([{ type: 'editing', node: 'grid', pointer: '/heading', state: 'begin' }])
  })

  it('types over the text the focus is on, each text of the node a stop of the Tab key while it is selected', async () => {
    command('select', { node: 'hero', answersPress: false })
    const soon = (expected: string[]) => vi.waitFor(() => expect(stops()).toEqual(expected))
    // One for a text in two paragraphs; the button is another node, and has its own.
    const stops = () => [...document.querySelectorAll('[tabindex]')].map(stop => stop.getAttribute('data-builder-text'))
    await soon(['/heading', '/headingAccent', '/body'])

    tells.mockClear()
    find('p').focus()
    key('Enter', find('p'))
    expect(said()).toEqual([{ type: 'editing', node: 'hero', pointer: '/body', state: 'begin' }])

    command('select', { node: 'hero-primaryButton', answersPress: false })
    await soon([])
    command('select', { node: 'grid', answersPress: false })
    await soon(['/heading'])
    stop()
    expect(document.body.innerHTML).toBe(PAGE)
  })

  it('types over the title the focus is on, whatever part of it was pressed before', () => {
    press('[data-builder-text="/headingAccent"]', 'click')
    command('select', { node: 'hero', answersPress: false })
    tells.mockClear()

    key('Enter', find('h1'))
    expect(said()).toEqual([{ type: 'editing', node: 'hero', pointer: '/heading', state: 'begin' }])
  })

  it('types over the words of the button the focus is on, not the first text of its section, and nothing at a link of other words', () => {
    find('[data-builder-node=grid]').insertAdjacentHTML('beforeend', '<button><i></i><span data-builder-text="/buttonText">Εγγραφή</span></button><a id="product" href="/products/1">Κούπα</a>')
    press('[data-builder-node=grid] h2', 'click')
    command('select', { node: 'grid', answersPress: false })
    tells.mockClear()

    key('Enter', find('[data-builder-node=grid] button'))
    expect(said()).toEqual([{ type: 'editing', node: 'grid', pointer: '/buttonText', state: 'begin' }])
    tells.mockClear()
    expect(key('Enter', find('#product')).defaultPrevented).toBe(false)
    expect(said()).toEqual([])
  })

  it('stops at the texts drawn now, as the width shows one and hides another', async () => {
    const stops = () => [...document.querySelectorAll('[tabindex]')].map(stop => stop.getAttribute('data-builder-text'))
    let hidden = '/body'
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      return this.getAttribute('data-builder-text') === hidden ? new DOMRect() : new DOMRect(0, 0, 100, 20)
    })
    vi.spyOn(Range.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect())
    command('select', { node: 'hero', answersPress: false })
    await vi.waitFor(() => expect(stops()).toEqual(['/heading', '/headingAccent']))

    hidden = '/headingAccent'
    window.dispatchEvent(new Event('resize'))
    await vi.waitFor(() => expect(stops()).toEqual(['/heading', '/body']))
  })

  it.each([
    ['with nothing selected', null, 'body'],
    ['in a field of it', 'hero', 'input'],
    ['on a link of another node', 'grid', 'a'],
  ])('is the page\'s own %s', (_case, node, on) => {
    command('select', { node, answersPress: false })
    tells.mockClear()

    expect(key('Enter', find(on)).defaultPrevented).toBe(false)
    expect(said()).toEqual([])
  })
})

describe('a text drawn outside what is outlined as its node', () => {
  beforeEach(() => {
    find('[data-builder-node=grid]').insertAdjacentHTML('beforeend', '<p><span data-builder-text="/label" data-builder-text-node="bar">Πρόοδος</span></p><div data-builder-node="bar"></div>')
  })

  it('picks its node and is typed over as its text', () => {
    press('[data-builder-text-node]')

    expect(said()).toEqual([{ type: 'pick', node: 'bar' }, { type: 'editing', node: 'bar', pointer: '/label', state: 'begin' }])
  })

  it('is the node\'s for the keyboard too, and the node stays outlined where it is', async () => {
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      return this.matches('[data-builder-node=bar]') ? new DOMRect(0, 300, 100, 8) : new DOMRect(0, 0, 100, 20)
    })
    command('select', { node: 'bar', answersPress: false })
    await vi.waitFor(() => expect(tells.mock.lastCall?.[0]).toMatchObject({ type: 'boxes', selected: { node: 'bar', y: 300, height: 8 } }))
    expect(find('[data-builder-text-node]').tabIndex).toBe(0)
    tells.mockClear()
    key('Enter', document.body)

    expect(said()).toEqual([{ type: 'editing', node: 'bar', pointer: '/label', state: 'begin' }])
  })
})

describe('what is typed', () => {
  it('is sent at a pause, not on each key, and only what changed', async () => {
    typeOver()
    for (const text of ['Καλησ', 'Καλησπ', 'Καλησπέρα']) type(text)
    expect(said()).toEqual([])

    await rest()
    expect(said()).toEqual([{ type: 'edit', ...HEADING, value: 'Καλησπέρα' }])
    await rest()
    key('Enter')
    expect(said().slice(1)).toEqual([{ type: 'editing', ...HEADING, state: 'end' }])
  })

  it('is sent whole at the end, before the end is told', () => {
    typeOver()
    type('Καλησπέρα')

    expect(key('Enter').defaultPrevented).toBe(true)
    expect(said()).toEqual([{ type: 'edit', ...HEADING, value: 'Καλησπέρα' }, { type: 'editing', ...HEADING, state: 'end' }])
  })

  it.each([['Enter', 'end'], ['Escape', 'cancel']])('ends by %s on a private page too, whose guard lets no key past the document', (name, state) => {
    const guard = new AbortController()
    document.addEventListener('keydown', event => event.stopPropagation(), { capture: true, signal: guard.signal })
    typeOver()
    type('Καλησπέρα')
    key(name)
    guard.abort()

    expect(said().at(-1)).toEqual({ type: 'editing', ...HEADING, state })
  })

  it('is nothing when the text ends as it began', () => {
    typeOver()
    type('Καλημέρα!')
    type('Καλημέρα')
    key('Enter')

    expect(said()).toEqual([{ type: 'editing', ...HEADING, state: 'cancel' }])
  })

  it('takes a new line on Enter where the text has several, read without the one a browser adds at the end', () => {
    typeOver('p', { node: 'hero', pointer: '/body' }, { value: 'Ένα', multiline: true })

    expect(key('Enter').defaultPrevented).toBe(false)
    type('Ένα\n\n')
    box().blur()
    expect(said()).toEqual([{ type: 'edit', node: 'hero', pointer: '/body', value: 'Ένα\n' }, { type: 'editing', node: 'hero', pointer: '/body', state: 'end' }])
  })

  it('ends a text of one line on the Enter of a keyboard that names no key', () => {
    typeOver()
    type('Καλησπέρα')
    expect(insert('', { inputType: 'insertParagraph' }).defaultPrevented).toBe(true)

    expect(said().at(-1)).toEqual({ type: 'editing', ...HEADING, state: 'end' })
  })

  it('neither ends nor is sent while a letter is being composed', async () => {
    typeOver()
    box().dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    type('Καλημέρα΄')
    await rest()
    key('Enter', box(), { isComposing: true })
    key('Escape', box(), { isComposing: true })
    expect(said()).toEqual([])
    expect(box()).not.toBeNull()

    box().textContent = 'Καλημέραά'
    box().dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
    await rest()
    expect(said()).toEqual([{ type: 'edit', ...HEADING, value: 'Καλημέραά' }])
  })

  it('stops at the limit and says so, once, and that there is room again', () => {
    typeOver()
    const paste = insert('!'.repeat(30))
    expect(paste.defaultPrevented).toBe(true)
    expect(box().textContent).toBe(`Καλημέρα${'!'.repeat(12)}`)
    expect(insert('?', { inputType: 'insertText' }).defaultPrevented).toBe(true)
    expect(said()).toEqual([{ type: 'editing', ...HEADING, state: 'full' }])

    type('Καλημέρα')
    expect(said().at(-1)).toEqual({ type: 'editing', ...HEADING, state: 'room' })
    // One in place of another fits.
    expect(insert('κ', { from: 0, to: 1, inputType: 'insertText' }).defaultPrevented).toBe(false)
  })

  it('writes nothing where nothing fits, so what the browser can undo stays', () => {
    typeOver('[data-builder-node=hero] h1', HEADING, { value: 'abcd', maxLength: 4 })
    const node = box().firstChild

    expect(insert('?', { inputType: 'insertText' }).defaultPrevented).toBe(true)
    expect(insert('?!')).toMatchObject({ defaultPrevented: true })
    expect(box().firstChild).toBe(node)
    expect(said()).toEqual([{ type: 'editing', ...HEADING, state: 'full' }])
  })

  it('is cut at the limit never through one letter of two halves', () => {
    typeOver('[data-builder-node=hero] h1', HEADING, { value: 'a', maxLength: 4 })
    insert('bc😀')

    expect(box().textContent).toBe('abc')
  })

  it.each([
    ['in the middle of a full text', 'abcdef', 6, 'ά', [3], 'abcdef', 3],
    ['at its start', 'abcdef', 6, 'ά', [0], 'abcdef', 0],
    ['at its end', 'abcdef', 6, 'ά', [6], 'abcdef', 6],
    ['where some of it fits', 'abcd', 6, 'xyz', [2], 'abxycd', 4],
    ['over a selection, longer than it', 'abcdef', 6, 'xyz', [1, 3], 'axydef', 3],
    ['over a selection, as long as it', 'abcdef', 6, 'xy', [1, 3], 'axydef', 3],
    ['of two halves, with room for one', 'abcde', 6, '😀', [2], 'abcde', 2],
    ['in a text stored longer than the limit', 'abcdefgh', 6, 'ά', [3], 'abcdefgh', 3],
  ] as const)('gives up what does not fit of a letter composed %s, and nothing around it', (_where, value, maxLength, data, [from, to], left, at) => {
    typeOver('[data-builder-node=hero] h1', HEADING, { value, maxLength })
    compose(data, from, to)

    expect(box().textContent).toBe(left)
    expect(cursor()).toBe(at)
  })

  it('takes the place of what is selected, or of the word a correction names', () => {
    typeOver()
    insert('Καλη\nσπέρα', { from: 0, to: 8 })
    expect(box().textContent).toBe('Καλη σπέρα')
    insert('\nνύχτα', { from: 10, named: [4, 10], inputType: 'insertReplacementText' })
    expect(box().textContent).toBe('Καλη νύχτα')
  })

  it.each([
    ['α\nβ', 'α β'], ['α \r\n\t β', 'α β'], ['α\n \n\nβ', 'α β'], ['\nα\n', ' α '], ['  α  β  ', '  α  β  '], ['\n', ' '], ['α \n', 'α '],
  ])('has %j in one line as %j', (pasted, line) => {
    typeOver('[data-builder-node=hero] h1', HEADING, { value: '' })
    // As the browser does with what needs no change.
    if (!insert(pasted).defaultPrevented) type(pasted)

    expect(box().textContent).toBe(line)
  })

  // Tried again from every space, this many would take a minute.
  it('takes a paste of any length in a time that grows with it alone', () => {
    typeOver()
    insert(`!${' '.repeat(300_000)}!`)

    expect(box().textContent).toBe(`Καλημέρα!${' '.repeat(11)}`)
  })

  it('has spaces for the line breaks of a paste into one line, and one kind of them into several', () => {
    typeOver()
    insert(' α\r\n β', { from: 8 })
    expect(box().textContent).toBe('Καλημέρα α β')
    key('Escape')

    typeOver('p', { node: 'hero', pointer: '/body' }, { value: 'Ένα', multiline: true })
    insert('\r\nδύο')
    expect(box().textContent).toBe('Ένα\nδύο')
  })
})

describe('a press while a text is typed over', () => {
  it('places the cursor in the text, and neither selects nor follows the link around it', () => {
    typeOver('[data-builder-text="/label"]', { node: 'hero-primaryButton', pointer: '/label' })

    expect(press('[data-builder-edited]', 'click').defaultPrevented).toBe(true)
    press('[data-builder-edited]')
    expect(said()).toEqual([])
    expect(box()).not.toBeNull()
  })
})

describe('the pointer while a text is typed over', () => {
  // The entry of a menu takes the focus as the pointer moves over it or leaves it.
  const EVENTS = ['pointermove', 'pointerenter', 'pointerleave', 'pointerdown', 'mousemove', 'mousedown', 'touchstart', 'pointerup', 'mouseup'] as const
  const heard = vi.fn<(type: string) => void>()
  const move = (on: Element) => EVENTS.forEach(type => on.dispatchEvent(new Event(type, { bubbles: !['pointerenter', 'pointerleave'].includes(type), cancelable: true })))
  beforeEach(() => {
    const entry = find('[data-builder-node=hero-primaryButton]')
    for (const type of EVENTS) entry.addEventListener(type, () => heard(type))
  })

  it('reaches nothing of the page, in the text or beside it, and is the page\'s again after', () => {
    typeOver('[data-builder-text="/label"]', { node: 'hero-primaryButton', pointer: '/label' })
    move(box())
    move(find('[data-builder-node=hero-primaryButton]'))
    expect(heard).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(box())

    key('Escape')
    move(find('[data-builder-node=hero-primaryButton]'))
    expect(heard.mock.calls.flat()).toEqual([...EVENTS])
  })

  // The browser moves the focus between a press and its release, and an entry of a
  // menu that hears a release without its press follows its link.
  it('is kept from the page to the end of the press that ends the typing, and the next press is the page\'s', () => {
    const entry = find('[data-builder-node=hero-primaryButton]')
    const PRESS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup'] as const
    const send = (type: string) => entry.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))
    typeOver('[data-builder-text="/label"]', { node: 'hero-primaryButton', pointer: '/label' })

    send('pointerdown')
    send('mousedown')
    box().blur()
    expect(said().at(-1)).toMatchObject({ type: 'editing', state: 'cancel' })
    send('pointerup')
    send('mouseup')
    expect(heard).not.toHaveBeenCalled()

    PRESS.forEach(send)
    expect(heard.mock.calls.flat()).toEqual([...PRESS])
  })
})

describe('the page under a text typed over', () => {
  /** Every way it ends. `kept` is whether what was typed stays. */
  const ENDINGS: [string, boolean, () => void][] = [
    ['Enter', true, () => key('Enter')],
    ['the focus leaving it', true, () => box().blur()],
    ['Esc', false, () => key('Escape')],
    ['another node selected', true, () => command('select', { node: 'grid', answersPress: false })],
    ['nothing selected', true, () => command('select', { node: null, answersPress: false })],
    ['the editor, whose node was moved or removed', true, () => command('text', { text: null })],
    ['the theme changing', true, () => command('theme', { settings: themeDefaultsFor('volt') })],
  ]

  it.each(ENDINGS)('is not redrawn until %s, and then is, with what there is', async (_how, kept, end) => {
    typeOver()
    api.routes({ '/api/builder/preview': answer('while typing') })
    send(DOCUMENTS)
    await settle()
    expect(preview.value).toBeNull()

    type('Καλησπέρα')
    end()
    expect(box()).toBeNull()
    expect(said().at(-1)).toEqual({ type: 'editing', ...HEADING, state: kept ? 'end' : 'cancel' })
    // Kept, the typed words stand until the page draws them itself; else its own are back at once.
    expect(find('h1').textContent).toBe(kept ? 'Καλησπέρακόσμε' : 'Καλημέρα κόσμε')

    api.routes({ '/api/builder/preview': answer('the newest') })
    send(DOCUMENTS)
    await settle()
    expect(preview.value).toEqual(answer('the newest'))
    // Its own nodes, for Vue to patch.
    expect(find('h1').innerHTML).toBe('Καλημέρα <span data-builder-text="/headingAccent">κόσμε</span>')
  })

  it('keeps the line of a text that was emptied until the page draws what there is instead', async () => {
    typeOver()
    type('')
    key('Enter')
    expect(said()).toEqual([{ type: 'edit', ...HEADING, value: '' }, { type: 'editing', ...HEADING, state: 'end' }])
    expect(find('h1').textContent).toBe('\u200Bκόσμε')

    send(DOCUMENTS)
    await settle()
    expect(find('h1').textContent).toBe('Καλημέρα κόσμε')
  })

  it('is free again when the page takes the text away by itself', async () => {
    typeOver()
    type('Καλησπέρα')
    find('[data-builder-node=hero]').remove()
    await flushPromises()

    expect(said().map(({ type, state }) => state ?? type)).toEqual(['edit', 'end'])
    send(DOCUMENTS)
    await settle()
    expect(preview.value).toEqual(answer('drawn'))
  })

  it('draws what it held at once when nothing was typed', async () => {
    typeOver()
    send(DOCUMENTS)
    await settle()
    expect(preview.value).toBeNull()

    key('Escape')
    await flushPromises()
    expect(preview.value).toEqual(answer('drawn'))
  })

  it('keeps the text of a pause from being drawn over the text of the end', async () => {
    typeOver()
    type('Καλησ')
    await rest()
    let late!: (value: BuilderPreviewResponse) => void
    api.routes({ '/api/builder/preview': () => new Promise<BuilderPreviewResponse>((resolve) => {
      late = resolve
    }) })
    send(DOCUMENTS)
    await settle()
    type('Καλησπέρα')
    key('Enter')

    late(answer('of the pause'))
    await flushPromises()
    expect(preview.value).toBeNull()
    expect(find('h1').textContent).toBe('Καλησπέρακόσμε')
  })

  it('draws the newest it held when the redraw at the end fails, and says it failed', async () => {
    typeOver()
    send(DOCUMENTS)
    await settle()
    type('Καλησπέρα')
    key('Enter')
    api.routes({ '/api/builder/preview': failWith(502) })
    send(DOCUMENTS)
    await settle()

    expect(preview.value).toEqual(answer('drawn'))
    expect(said().at(-1)).toEqual({ type: 'failed' })
  })

  it('is as it was when the canvas stops', () => {
    typeOver()
    type('Καλησπέρα')
    stop()

    expect(document.body.innerHTML).toBe(PAGE)
    expect(document.head.querySelector('style')?.textContent ?? '').not.toContain(BUILDER_CANVAS_EDITED_ATTRIBUTE)
  })
})

describe('the focus', () => {
  it('goes back to where it was once the text ends by a key, and nowhere when it was taken', () => {
    const link = find('a')
    link.focus()
    typeOver('[data-builder-text="/label"]', { node: 'hero-primaryButton', pointer: '/label' })
    key('Enter')
    expect(document.activeElement).toBe(link)

    typeOver()
    find('input').focus()
    expect(box()).toBeNull()
    expect(document.activeElement).toBe(find('input'))
  })
})

describe('undo and redo', () => {
  it.each([
    [{ key: 'z', ctrlKey: true }, 'undo'],
    [{ key: 'Z', metaKey: true, shiftKey: true }, 'redo'],
    [{ key: 'y', ctrlKey: true }, 'redo'],
    // A keyboard that types Greek: the key's place says which it is.
    [{ key: 'ζ', code: 'KeyZ', ctrlKey: true }, 'undo'],
  ])('are the editor\'s: %j', (pressed, step) => {
    expect(key(pressed.key, document.body, pressed).defaultPrevented).toBe(true)
    expect(said()).toEqual([{ type: 'history', step }])
  })

  it('are the text\'s own while it is typed over, and a field\'s', () => {
    typeOver()
    expect(key('z', box(), { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(key('z', find('input'), { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(said()).toEqual([])
  })
})
