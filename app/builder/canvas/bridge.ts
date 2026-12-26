import type { NuxtApp } from '#app'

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
 *   and its `closes` the closing buttons of open windows, which the toolbar
 *   keeps off: what is over the frame takes the press.
 * - Ctrl+K / Cmd+K is the editor's assistant, not the store's search: the
 *   canvas tells the editor to open it.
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

  /**
   * The node a pointer is on: the innermost node mark around it, or the item
   * of a Nuxt UI list the pointer is in (`BUILDER_CANVAS_ITEMS_ATTRIBUTE`).
   */
  function nodeAt(target: EventTarget | null): string | null {
    for (let element = target instanceof Element ? target : null; element; element = element.parentElement) {
      const own = element.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)
      if (own) return own
      const list = element.parentElement
      const ids = list?.getAttribute(BUILDER_CANVAS_ITEMS_ATTRIBUTE)?.split(' ')
      const item = list && ids?.[Array.prototype.indexOf.call(list.children, element)]
      if (item) return item
    }
    return null
  }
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

  /** Says where the sections are, once per frame however many changes ask for it. */
  function measure(): void {
    if (measuring) return
    measuring = requestAnimationFrame(() => {
      measuring = 0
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
        if (scroller) scroller.scrollTo({ top: scroller.scrollTop + offset, behavior: 'smooth' })
        else window.scrollTo({ top: window.scrollY + offset, behavior: 'smooth' })
      }
    }
    measure()
  }

  function select(node: string | null): void {
    selected = node
    selection.value = node === null ? null : { node }
    // What holds it may open for it (a tab) before it has a place.
    void nextTick(showSelected)
  }

  async function show(answer: BuilderPreviewResponse): Promise<void> {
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
      // The route logs its own failure; the canvas keeps what it last drew.
      if (request === latest) tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'failed' })
    }
  }

  // The theme being edited, drawn over the store's published one: a stylesheet
  // compiled here from settings the schema has checked, never CSS sent in.
  const themeStyle = document.createElement('style')
  themeStyle.setAttribute('data-builder-theme', '')

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== origin) return
    const command = ZodBuilderCanvasCommand.safeParse(event.data)
    if (!command.success) return
    if (command.data.type === 'select') {
      select(command.data.node)
      return
    }
    if (command.data.type === 'changed') {
      changed = command.data.nodes
      measure()
      return
    }
    if (command.data.type === 'theme') {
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
  window.addEventListener('scroll', measure, { capture: true, passive: true, signal })
  window.addEventListener('resize', measure, { signal })
  const resizing = new ResizeObserver(measure)
  resizing.observe(document.body)

  document.addEventListener('click', (event) => {
    const node = nodeAt(event.target)
    if (node) {
      event.preventDefault()
      event.stopPropagation()
      tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'pick', node })
      return
    }
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
    if (!link) return
    event.preventDefault()
    const target = new URL(link.href, window.location.href)
    if (target.origin === origin) tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'navigate', path: target.pathname })
  }, { capture: true, signal })

  // The store's own search answers Ctrl+K / Cmd+K and does not on the canvas
  // (`useSearchShortcut`): the editor's assistant does, wherever the focus is.
  document.addEventListener('keydown', (event) => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return
    event.preventDefault()
    tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'assistant' })
  }, { capture: true, signal })

  document.addEventListener('submit', event => event.preventDefault(), { capture: true, signal })

  tell({ channel: BUILDER_CANVAS_CHANNEL, type: 'ready' })

  return () => {
    themeStyle.remove()
    listening.abort()
    resizing.disconnect()
    cancelAnimationFrame(measuring)
    clearTimeout(pending)
    latest++
  }
}
