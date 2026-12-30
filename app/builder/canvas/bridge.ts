import type { NuxtApp } from '#app'
import { nodeAt, textAt } from './marks'
import type { CanvasText } from './marks'
import { TEXT_EDIT_STYLE, startTextEdit, takesPlainText } from './textEdit'
import type { TextEdit } from './textEdit'

/** What the Tab key stops at by itself. */
const CONTROLS = 'a[href], button'

/** What a pointer does on a page, but for the click, which picks. */
const POINTER_EVENTS = [
  'pointerover', 'pointerenter', 'pointermove', 'pointerout', 'pointerleave', 'pointerdown', 'pointerup', 'pointercancel',
  'mouseover', 'mouseenter', 'mousemove', 'mouseout', 'mouseleave', 'mousedown', 'mouseup',
  'touchstart', 'touchmove', 'touchend', 'touchcancel',
] as const

/**
 * The canvas's half of the editor's preview: a store page, framed by the
 * editor on the same origin (`builderFraming`), that draws the working
 * copies the editor sends instead of the published store.
 *
 * - It takes a command only from its parent window, its own origin, on its
 *   channel, and only if it parses (`ZodBuilderCanvasCommand`).
 * - The copies are drawn by the storefront itself: one request to
 *   `POST /api/builder/preview` (the published pipeline, run on the copies)
 *   puts the answer in `useBuilderCanvasPreview`, where `useBuilderPage` and
 *   `useNavigation` read it. Every design draws them with its own components.
 *   A burst of changes is one request (`BUILDER_CANVAS_PREVIEW_DELAY_MS`), and
 *   an answer overtaken by a later request is dropped.
 * - A preview is a picture of the store, not a store to shop in: a click on
 *   a section selects it in the editor, a link outside the sections asks the
 *   editor to open where it leads (the canvas stays put), and a form is
 *   never sent.
 * - On a private page's preview (`PRIVATE_PAGES`) the editor asks for that answer
 *   and sends it (`preview` command): nothing in there holds a session. Its
 *   guard stops every press and key at the document, where this listens too.
 * - It says where the section under the pointer and the selected one are
 *   drawn (`boxes`), whenever that changes: the pointer moves to another
 *   section, the selection changes, the page scrolls, resizes or is redrawn.
 *   The editor draws the outlines and the toolbar over the frame, in its own
 *   look; the store's page is never painted on. Its `changed` are the
 *   sections the assistant changed (`changed` command), outlined the same way,
 *   and its `closes` the closing buttons of open windows and its `pressed` the
 *   place last pressed, which the toolbar keeps off: what is over the frame
 *   takes the press.
 * - What was pressed stays under the pointer, for the second press of a double
 *   click: a press stops the page where its own scroll has it, and what it
 *   picked is not brought further into view. What the pick opens or closes may
 *   still move it, so both presses are of what the first was on.
 * - Ctrl+K / Cmd+K is the editor's assistant, not the store's search: the
 *   canvas tells the editor to open it. Undo and redo are the editor's too.
 * - A double click on a text marked with its setting (`useBuilderMark().text`),
 *   or Enter on the selected one, which Tab reaches, types over it where it stands
 *   (`textEdit.ts`). What is typed over is what the editor says is stored,
 *   and what was typed is sent at a pause and at the end, never on each key.
 *   Until it ends, what the page would be redrawn with is held: a redraw
 *   would take the text away. It ends with Enter (in a text of one line), with
 *   Esc, which leaves the text as it was, when the focus leaves it, when
 *   another node is selected, the theme changes, the page takes the text
 *   away, or the editor says so (its node was moved or removed). Nothing else
 *   of the page answers the pointer meanwhile. The editor
 *   answers every ending with the documents as they are, and until they are
 *   drawn the typed text stays where it is.
 *
 * Answers the function that stops it.
 */
export function startBuilderCanvas(nuxtApp: NuxtApp, preview: Ref<BuilderPreviewResponse | null>, selection: Ref<{ node: string } | null>, design: StorefrontDesign | null): () => void {
  const origin = window.location.origin
  const listening = new AbortController()
  const { signal } = listening
  const tell = (event: BuilderCanvasEvent) => window.parent.postMessage(event, origin)

  let pending: ReturnType<typeof setTimeout> | undefined
  let latest = 0
  let hovered: string | null = null
  let selected: string | null = null
  let changed: string[] = []
  let measuring = 0

  /** The text asked of the editor, to be typed over once it answers. */
  let asked: CanvasText | null = null
  /** The text being typed over: what it was when it began, and what of it the editor has been sent. */
  let typing: { edit: TextEdit, node: string, pointer: SettingsPointer, first: string, sent: string } | null = null
  /** Texts typed over that wait, as they were left, to be drawn by the page itself. */
  let typed: TextEdit[] = []
  /** The newest answer that came while a text was typed over. */
  let held: BuilderPreviewResponse | null = null
  /** The text last pressed, which a second press types over, and Enter while its node is selected. */
  let pressed: CanvasText | null = null
  /** Where the selected node was pressed, as a place in the element there: until something else than that press selects one. */
  let place: { node: string, on: Element, x: number, y: number } | null = null
  /** What scrolls to show what was selected last, the page or a window on it. */
  let scrolling: Element | null = null

  /**
   * Every element that draws a node. A section marks one; a static part may
   * be drawn twice, one of them per screen width (a band's "see all" beside
   * its heading on a desk, under what it lists on a phone); an item of a
   * Nuxt UI list is the child of the list at the node's position.
   */
  const marksOf = (node: string): HTMLElement[] => [
    ...document.querySelectorAll<HTMLElement>(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="${CSS.escape(node)}"]`),
    ...[...document.querySelectorAll<HTMLElement>(`[${BUILDER_CANVAS_ITEMS_ATTRIBUTE}~="${CSS.escape(node)}"]`)].flatMap((list) => {
      const item = list.children[list.getAttribute(BUILDER_CANVAS_ITEMS_ATTRIBUTE)!.split(' ').indexOf(node)]
      return item instanceof HTMLElement ? [item] : []
    }),
  ]

  /** Where one marking element is drawn, in view; `null` for one not drawn at this width. */
  function boxOfMark(node: string, element: HTMLElement): BuilderCanvasBox | null {
    // A static part marks its own element, which has a box. A section's mark
    // is `display: contents`, which has none: the section is the box of what
    // it holds.
    const own = element.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(element)
    const { x, y, width, height } = own.width > 0 || own.height > 0 ? own : range.getBoundingClientRect()
    // What overflows sideways (a row that scrolls) is not in view: the box is
    // what the frame shows, so its outline and insert points stay on screen.
    const left = Math.max(x, 0)
    const right = Math.min(x + width, window.innerWidth)
    return right > left && height > 0 ? { node, x: left, y, width: right - left, height } : null
  }

  /** Where a node is drawn: its first marking element drawn at this width. */
  function drawnMark(node: string | null) {
    if (!node) return null
    for (const element of marksOf(node)) {
      const box = boxOfMark(node, element)
      if (box) return { box, element }
    }
    return null
  }

  const boxOf = (node: string | null) => drawnMark(node)?.box ?? null

  /** Where the place last pressed is now, in view or not; `null` once the page has taken it away. */
  function placeNow() {
    if (!place?.on.isConnected) return null
    const { x, y } = place.on.getBoundingClientRect()
    return { x: x + place.x, y: y + place.y }
  }

  /** That place of the selected node, as the box the toolbar keeps off. */
  function boxOfPlace(): BuilderCanvasBox | null {
    const at = placeNow()
    if (!at || place!.node !== selected) return null
    return { node: selected, x: at.x - BUILDER_CANVAS_PRESS_SIZE / 2, y: at.y - BUILDER_CANVAS_PRESS_SIZE / 2, width: BUILDER_CANVAS_PRESS_SIZE, height: BUILDER_CANVAS_PRESS_SIZE }
  }

  /**
   * Says where the sections are, once per frame however many changes ask for
   * it. What moves them may show another text or hide one (another width, a
   * section whose script has come), so the stops of the Tab key follow here.
   */
  function measure(): void {
    if (measuring) return
    measuring = requestAnimationFrame(() => {
      measuring = 0
      placeStops()
      tell({
        channel: BUILDER_CANVAS_CHANNEL,
        type: 'boxes',
        hover: hovered === selected ? null : boxOf(hovered),
        selected: boxOf(selected),
        changed: changed.flatMap((node) => {
          const box = boxOf(node)
          return box ? [box] : []
        }),
        closes: [...document.querySelectorAll<HTMLElement>(`[${BUILDER_CANVAS_CLOSE_ATTRIBUTE}]`)].flatMap((element) => {
          const box = boxOfMark(element.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)!, element)
          return box ? [box] : []
        }),
        pressed: boxOfPlace(),
      })
    })
  }

  /**
   * How much of the top of the viewport the store keeps covered: the bottom
   * of whatever is pinned there (a sticky or fixed header, an announcement
   * bar), measured where it stands now, in every design alike. What reaches
   * past half the viewport is an overlay, not a header, and is left out.
   */
  function pinnedTop(): number {
    let bottom = 0
    for (const share of BUILDER_CANVAS_PINNED_SAMPLES) {
      for (let element: Element | null = document.elementFromPoint(window.innerWidth * share, 0); element && element !== document.body; element = element.parentElement) {
        const { position } = getComputedStyle(element)
        if (position !== 'fixed' && position !== 'sticky') continue
        const rect = element.getBoundingClientRect()
        if (rect.top <= 0 && rect.bottom < window.innerHeight / 2) bottom = Math.max(bottom, rect.bottom)
      }
    }
    return bottom
  }

  /** Reveal in the nearest scrolling box, or below the store's pinned header.
   * scrollIntoView would also scroll the editor around the same-origin frame. */
  function showSelected(): void {
    const mark = drawnMark(selected)
    if (mark) {
      const { box, element } = mark
      let parent = element.parentElement
      while (parent && parent !== document.body) {
        if (parent.scrollHeight > parent.clientHeight && ['auto', 'scroll'].includes(getComputedStyle(parent).overflowY)) break
        parent = parent.parentElement
      }
      const scroller = parent === document.body ? null : parent
      const top = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : pinnedTop()
      const height = scroller ? scroller.clientHeight : window.innerHeight - top
      const inSight = Math.min(box.y + box.height, top + height) - Math.max(box.y, top)
      if (inSight <= 0 || (box.height <= height && inSight < box.height / 2)) {
        const offset = box.y - top
        const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
        scrolling = scroller ?? document.documentElement
        if (scroller) scroller.scrollTo({ top: scroller.scrollTop + offset, behavior })
        else window.scrollTo({ top: window.scrollY + offset, behavior })
      }
    }
    measure()
  }

  /**
   * The text drawn where the pointer is, whatever lies over it: a linked card's
   * link covers all the card holds, its texts too.
   */
  function textUnder({ clientX, clientY }: MouseEvent) {
    for (const element of document.elementsFromPoint(clientX, clientY)) {
      const text = textAt(element)
      const there = text && [...text.mark.getClientRects()].some(({ left, right, top, bottom }) => clientX >= left && clientX <= right && clientY >= top && clientY <= bottom)
      if (there) return text
    }
    return null
  }

  /** The texts of a node drawn at this width, each once, in the order they are drawn. */
  function textsOf(node: string | null): CanvasText[] {
    if (!node) return []
    const inMarks = marksOf(node).flatMap(mark => [mark, ...mark.querySelectorAll<HTMLElement>(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`)])
    const named = document.querySelectorAll<HTMLElement>(`[${BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE}="${CSS.escape(node)}"]`)
    const texts = [...new Set([...inMarks, ...named])]
      .toSorted((one, other) => one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
      .flatMap(element => textAt(element)?.mark === element ? [textAt(element)!] : [])
      .filter(text => text.node === node && boxOfMark(node, text.mark))
    return texts.filter(({ pointer }, at) => texts.findIndex(text => text.pointer === pointer) === at)
  }

  /**
   * The text Enter types over: the one last pressed, else the first; with the
   * focus on a text, or on a link or a button, only what is written there.
   */
  function chosenText(focused: EventTarget | null) {
    const at = focused instanceof Element && focused.matches(`${CONTROLS}, [${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`) ? focused : null
    const texts = textsOf(selected).filter(({ mark }) => !at || at.contains(mark) || mark.contains(at))
    return texts.find(({ mark }) => mark === at)
      ?? texts.find(({ node, pointer }) => pressed?.node === node && pressed.pointer === pointer)
      ?? texts[0] ?? null
  }

  /**
   * The texts of the selected node are stops of the Tab key, so that one is
   * reached with the keyboard alone: chosen in the outline, then Tab into the
   * page, and Enter. The words of a link or a button are reached at its own
   * stop (`chosenText`).
   */
  let stops: HTMLElement[] = []
  function placeStops(): void {
    const next = textsOf(selected).map(({ mark }) => mark).filter(mark => !mark.closest(CONTROLS))
    // One that stays a stop is left alone: it may have the focus.
    for (const stop of stops) if (!next.includes(stop)) stop.removeAttribute('tabindex')
    for (const stop of next) stop.tabIndex = 0
    stops = next
  }

  const tellEditing = ({ node, pointer }: { node: string, pointer: SettingsPointer }, state: Extract<BuilderCanvasEvent, { type: 'editing' }>['state']) =>
    tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'editing', node, pointer, state })

  function ask(text: CanvasText): void {
    if (!takesPlainText()) {
      tellEditing(text, 'panel')
      return
    }
    asked = text
    tellEditing(text, 'begin')
  }

  /** Sends what was typed since it was last sent. */
  function sendTyped(value: string): void {
    if (!typing || value === typing.sent) return
    typing.sent = value
    tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'edit', node: typing.node, pointer: typing.pointer, value })
  }

  function typeOver(text: BuilderCanvasText): void {
    const from = asked
    // The answer to a request before the last: the last has its own, or had it.
    if (typing || from?.node !== text.node || from.pointer !== text.pointer) return
    asked = null
    if (!from.mark.isConnected) {
      tellEditing(text, 'cancel')
      return
    }
    typed = typed.filter((edit) => {
      if (edit.mark === from.mark) edit.restore()
      return edit.mark !== from.mark
    })
    const edit = startTextEdit(from.mark, text, {
      paused: sendTyped,
      full: full => typing && tellEditing(typing, full ? 'full' : 'room'),
      over: ({ keep, back }) => endTyping(keep, back),
    })
    const first = edit.read()
    typing = { edit, node: text.node, pointer: text.pointer, first, sent: first }
    measure()
  }

  /** Ends the typing, if a text is typed over: kept, or as it was when it began. */
  function endTyping(keep: boolean, back = false): void {
    if (!typing) return
    const { edit, node, pointer, first } = typing
    const value = edit.read()
    const changed = keep && value !== first
    const wasSent = typing.sent !== first
    if (changed) sendTyped(value)
    typing = null
    edit.close(back)
    // What was asked for so far has the text of a pause, not of the end: the
    // editor answers the end with the documents as they are now.
    clearTimeout(pending)
    latest++
    if (changed) typed.push(edit)
    else edit.restore()
    tellEditing({ node, pointer }, changed ? 'end' : 'cancel')
    if (held && !changed && !wasSent) void show(held)
    else measure()
  }

  /** `answersPress` when a press on the page picked it: the page then stays where it was pressed, for a second press. */
  function select(node: string | null, answersPress: boolean): void {
    if (typing && node !== typing.node) endTyping(true)
    selected = node
    if (!answersPress) place = null
    selection.value = node === null ? null : { node }
    // What holds it may open for it (a tab) before it has a place.
    void nextTick(place ? measure : showSelected)
  }

  async function show(answer: BuilderPreviewResponse): Promise<void> {
    if (typing) {
      held = answer
      return
    }
    held = null
    // The page's own nodes, for Vue to patch.
    for (const edit of typed) edit.restore()
    typed = []
    keepIconDrawings(nuxtApp, ...previewIconDrawings(answer))
    preview.value = answer
    await nextTick()
    tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'drawn', readFailed: previewReadFailed(answer) })
    // A move or a duplicate redraws the page: the selection stays in view.
    showSelected()
  }

  async function draw(documents: BuilderCanvasDocuments): Promise<void> {
    const request = ++latest
    try {
      const answer = await nuxtApp.runWithContext(() => $api<BuilderPreviewResponse>('/api/builder/preview', {
        method: 'POST',
        body: { documents },
      }))
      if (request === latest) await show(answer)
    }
    catch {
      // The route logs its own failure; the canvas keeps what it last drew,
      // or draws the newest answer a text typed over held back.
      if (request !== latest) return
      if (held && !typing) await show(held)
      tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'failed' })
    }
  }

  // The theme being edited, drawn over the store's published one: a stylesheet
  // compiled here from settings the schema has checked, never CSS sent in.
  const themeStyle = document.createElement('style')
  themeStyle.setAttribute('data-builder-theme', '')

  const editStyle = document.createElement('style')
  editStyle.textContent = TEXT_EDIT_STYLE
  document.head.append(editStyle)

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== origin) return
    const command = ZodBuilderCanvasCommand.safeParse(event.data)
    if (!command.success) return
    if (command.data.type === 'select') {
      select(command.data.node, command.data.answersPress)
      return
    }
    if (command.data.type === 'changed') {
      changed = command.data.nodes
      measure()
      return
    }
    if (command.data.type === 'text') {
      if (command.data.text) typeOver(command.data.text)
      else endTyping(true)
      return
    }
    if (command.data.type === 'theme') {
      endTyping(true)
      themeStyle.textContent = themeCss(command.data.settings, design)
      // Last in the head: same specificity as the store's own theme block, so it wins.
      document.head.append(themeStyle)
      measure()
      return
    }
    if (command.data.type === 'preview') {
      void show(command.data.preview)
      return
    }
    const { documents } = command.data
    clearTimeout(pending)
    pending = setTimeout(() => draw(documents), BUILDER_CANVAS_PREVIEW_DELAY_MS)
  }, { signal })

  document.addEventListener('pointerover', (event) => {
    const node = nodeAt(event.target)
    if (node === hovered) return
    hovered = node
    measure()
  }, { signal })
  document.documentElement.addEventListener('pointerleave', () => {
    hovered = null
    measure()
  }, { signal })
  // While a text is typed over the pointer is for that text alone: a menu gives
  // the focus to the entry the pointer is on, and a carousel moves with it. What
  // the browser does by itself stays: the cursor, a selection, and the focus of
  // a press elsewhere, which ends the typing. That press is kept from the page to
  // its end: a menu that hears a release without its press follows the entry's link.
  let pressing = false
  for (const type of POINTER_EVENTS) {
    document.addEventListener(type, (event) => {
      if (type === 'pointerdown') pressing = typing !== null
      // The root's own `pointerleave` is the canvas's, for the hovered node.
      if ((typing || pressing) && event.target !== document.documentElement) event.stopPropagation()
      if (type === 'mouseup' || type === 'pointercancel') pressing = false
    }, { capture: true, passive: true, signal })
  }
  window.addEventListener('scroll', measure, { capture: true, passive: true, signal })
  window.addEventListener('resize', measure, { signal })
  const resizing = new ResizeObserver(measure)
  resizing.observe(document.body)

  // A page still on its way to what was selected would have something else there at the second press.
  document.addEventListener('pointerdown', () => {
    scrolling?.scrollTo({ top: scrolling.scrollTop, behavior: 'instant' })
    scrolling = null
  }, { capture: true, passive: true, signal })

  document.addEventListener('click', (event) => {
    // The press has placed the cursor: the link or the button around the text does nothing.
    if (typing?.edit.holds(event.target)) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    const node = nodeAt(event.target)
    // The second press of a double click is of what the first picked, whatever stands there by now.
    const again = event.detail > 1 && place !== null
    if (node || again) {
      event.preventDefault()
      event.stopPropagation()
    }
    if (again) return
    place = null
    if (node) {
      // The click a key makes on a link or a button is no press, and says no place.
      if (event.detail > 0) {
        pressed = textUnder(event)
        const on = pressed?.mark ?? event.target as Element
        const { x, y } = on.getBoundingClientRect()
        place = { node, on, x: event.clientX - x, y: event.clientY - y }
      }
      tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'pick', node })
      return
    }
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
    if (!link) return
    event.preventDefault()
    const target = new URL(link.href, window.location.href)
    if (target.origin === origin) tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'navigate', path: target.pathname })
  }, { capture: true, signal })

  document.addEventListener('dblclick', (event) => {
    if (!place || !pressed || typing?.edit.holds(event.target)) return
    const { node, pointer, mark } = pressed
    // The page may have been redrawn since the first press, with another element for that text.
    const text = mark.isConnected ? pressed : textsOf(node).find(text => text.pointer === pointer)
    if (text) ask(text)
  }, { capture: true, signal })

  const FIELDS = `input, textarea, select, [${BUILDER_CANVAS_EDITED_ATTRIBUTE}]`

  document.addEventListener('keydown', (event) => {
    const inField = event.target instanceof Element && event.target.closest(FIELDS) !== null
    if (event.key === 'Enter' && !(event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)) {
      // On the selected node itself, or with the focus on nothing: elsewhere Enter is the link's or the button's.
      const here = event.target === document.body || nodeAt(event.target) === selected
      const text = here && !inField ? chosenText(event.target) : null
      if (!text) return
      event.preventDefault()
      event.stopPropagation()
      if (!event.repeat) ask(text)
      return
    }
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return
    // The store's own search answers Ctrl+K / Cmd+K and does not on the canvas
    // (`useSearchShortcut`): the editor's assistant does, wherever the focus is.
    if (isLetterKey(event, 'k') && !event.shiftKey) {
      event.preventDefault()
      tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'assistant' })
      return
    }
    // A field, and the text being typed over, has its own.
    if (inField) return
    const step = isLetterKey(event, 'z') ? event.shiftKey ? 'redo' : 'undo' : isLetterKey(event, 'y') && !event.shiftKey ? 'redo' : null
    if (!step) return
    event.preventDefault()
    tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'history', step })
  }, { capture: true, signal })

  document.addEventListener('submit', event => event.preventDefault(), { capture: true, signal })

  tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'ready' })

  return () => {
    typing?.edit.close(false)
    for (const edit of [...typed, ...(typing ? [typing.edit] : [])]) edit.restore()
    typing = null
    for (const stop of stops) stop.removeAttribute('tabindex')
    editStyle.remove()
    themeStyle.remove()
    listening.abort()
    resizing.disconnect()
    cancelAnimationFrame(measuring)
    clearTimeout(pending)
    latest++
  }
}
