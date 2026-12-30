/**
 * A text of the page typed over where it is drawn: the half of the canvas
 * that touches the page (`bridge.ts` talks to the editor).
 *
 * The page's own nodes are never typed in. They are what Vue drew and will
 * patch, so they are set aside whole and a box of ours stands in their place,
 * plain text only, holding what is stored: what a page draws for a setting is
 * not always the setting (a section's own words for an empty one, a text in
 * paragraphs, words made strong). `restore` puts the page's nodes back, which
 * has to happen before the next redraw.
 */

/** The words of a mark are its texts and the elements that hold words, but for a part marked by itself and what is only for show. */
function wordsOf(mark: HTMLElement): ChildNode[] {
  const apart = `[${BUILDER_CANVAS_TEXT_ATTRIBUTE}], [aria-hidden="true"]`
  return [...mark.childNodes].filter(node => node.textContent?.trim()
    && (node instanceof Text || (node instanceof Element && !node.matches(apart) && !node.querySelector(apart))))
}

/** Whether this browser can take plain text alone in an element: one that cannot refuses the value. */
export function takesPlainText(): boolean {
  const probe = document.createElement('span')
  try {
    probe.contentEditable = 'plaintext-only'
  }
  catch {
    return false
  }
  return probe.contentEditable === 'plaintext-only'
}

/** A text in one line: each line break a space, with the white space around it. Line by line, since a pattern that looks for white space before a break tries again from every space of a long run. */
function inOneLine(text: string): string {
  const lines = text.split(/[\r\n]/)
  const last = lines.length - 1
  if (last === 0) return text
  return lines.map((line, at) => at === 0 ? line.trimEnd() : at === last ? line.trimStart() : line.trim())
    .filter((line, at) => line || at === 0 || at === last)
    .join(' ')
}

/** The first `length` characters of a text, never half of one that takes two. */
function cut(text: string, length: number): string {
  const end = /[\uD800-\uDBFF]/.test(text.charAt(length - 1)) ? length - 1 : length
  return text.slice(0, end)
}

/**
 * The last line break of a text is drawn only when another follows it, so a
 * text that ends in one is written with one more, as the browser itself does
 * when Enter is pressed at the end, and read without it.
 */
const drawnText = (value: string): string => value.endsWith('\n') ? `${value}\n` : value
const readText = (box: HTMLElement): string => (box.textContent ?? '').replace(/\n$/, '')

/** A character that takes no room, for a text without any to keep the height of a line. */
const EMPTY_LINE = '\u200B'

/** How a text being typed looks: its spaces and line breaks as typed, and an empty one a line high, with the words the page draws while nothing is stored as a hint. */
export const TEXT_EDIT_STYLE = `
  [${BUILDER_CANVAS_EDITED_ATTRIBUTE}] { white-space: pre-wrap; cursor: text; user-select: text; }
  [${BUILDER_CANVAS_EDITED_ATTRIBUTE}]:empty::before { content: "${EMPTY_LINE}"; }
  [${BUILDER_CANVAS_EDITED_ATTRIBUTE}][aria-placeholder]:empty::before { content: attr(aria-placeholder); opacity: 0.6; }
`

export interface TextEditListener {
  /** What was typed so far, once the typing rests (`BUILDER_CANVAS_EDIT_PAUSE_MS`). */
  paused: (value: string) => void
  /** Something was refused because nothing more fits; `false` once there is room again. */
  full: (full: boolean) => void
  /** It is over: to be kept or not, and whether the keyboard goes back to where it was. */
  over: (how: { keep: boolean, back: boolean }) => void
}

export interface TextEdit {
  readonly mark: HTMLElement
  holds: (target: EventTarget | null) => boolean
  read: () => string
  /** Ends the typing: what was typed stays drawn, as a text like any other, until `restore`. */
  close: (back: boolean) => void
  /** Puts the page's own nodes back in their place. */
  restore: () => void
}

export function startTextEdit(mark: HTMLElement, text: BuilderCanvasText, listener: TextEditListener): TextEdit {
  const listening = new AbortController()
  const { signal } = listening
  const { multiline } = text
  const most = text.maxLength ?? Number.POSITIVE_INFINITY
  /** Line breaks of any system as one kind, or as spaces where the text has one line. */
  const plain = (typed: string) => multiline ? typed.replaceAll(/\r\n?/g, '\n') : inOneLine(typed)
  const stored = plain(text.value)

  const own = [...mark.childNodes]
  const words = wordsOf(mark)
  const drawn = words.map(node => node.textContent).join('').trim()
  // The same text drawn as several elements side by side (paragraphs, the
  // words for a phone and for a desk): the one pressed holds all of it.
  const others = [...mark.parentElement!.children].filter((other): other is HTMLElement => other instanceof HTMLElement && other !== mark
    && other.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) === text.pointer && !other.hasAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)
    && other.getAttribute(BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE) === mark.getAttribute(BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE))
    .map(element => ({ element, display: element.style.display }))

  const box = document.createElement('span')

  /** How many characters of `root` come before a place in it. */
  function charactersBefore(root: Node, container: Node, offset: number): number {
    const range = document.createRange()
    range.selectNodeContents(root)
    range.setEnd(container, offset)
    return range.toString().trimStart().length
  }

  function select(start: number, end = start): void {
    const node = box.firstChild
    const range = document.createRange()
    if (node) {
      range.setStart(node, start)
      range.setEnd(node, end)
    }
    else {
      range.selectNodeContents(box)
    }
    const selection = getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }

  function write(value: string): void {
    box.replaceChildren(...(value ? [drawnText(value)] : []))
  }

  /** The word the double click chose, where the page draws what is stored; else the end of the text. */
  function chosen(): [number, number] {
    const selection = getSelection()
    const range = selection?.rangeCount ? selection.getRangeAt(0) : undefined
    if (!range || range.collapsed || drawn !== stored || !mark.contains(range.commonAncestorContainer)) return [stored.length, stored.length]
    const within = (offset: number) => Math.min(offset, stored.length)
    return [within(charactersBefore(mark, range.startContainer, range.startOffset)), within(charactersBefore(mark, range.endContainer, range.endOffset))]
  }
  const [from, to] = chosen()

  const before = document.activeElement
  box.setAttribute(BUILDER_CANVAS_EDITED_ATTRIBUTE, '')
  box.contentEditable = 'plaintext-only'
  box.setAttribute('role', 'textbox')
  box.setAttribute('aria-label', text.name)
  box.setAttribute('aria-multiline', String(multiline))
  // What the page draws while nothing is stored is what it draws again if nothing is typed.
  if (!stored) box.setAttribute('aria-placeholder', drawn)
  write(stored)
  mark.replaceChildren(...(words.length ? own.flatMap(node => node === words[0] ? [box] : words.includes(node) ? [] : [node]) : [box, ...own]))
  for (const { element } of others) element.style.display = 'none'
  box.focus({ preventScroll: true })
  select(from, to)

  let composing = false
  let full = false
  /** No key was pressed anew since it opened: what repeats is the Enter that opened it, still held. */
  let opening = true
  let pause: ReturnType<typeof setTimeout> | undefined

  function tellFull(next: boolean): void {
    if (next === full) return
    full = next
    listener.full(next)
  }

  function typed(): void {
    // What is left of an emptied text is a line break: without it the hint is drawn again.
    if (!readText(box)) box.replaceChildren()
    if (readText(box).length < most) tellFull(false)
    clearTimeout(pause)
    pause = setTimeout(() => listener.paused(readText(box)), BUILDER_CANVAS_EDIT_PAUSE_MS)
  }

  box.addEventListener('beforeinput', (event) => {
    // A letter being composed (an accent, a dead key) cannot be refused: it is measured once it is whole.
    if (!event.inputType.startsWith('insert') || event.isComposing || event.inputType === 'insertCompositionText') return
    const breaks = event.inputType === 'insertLineBreak' || event.inputType === 'insertParagraph'
    if (breaks && !multiline) {
      // Enter of a keyboard on a screen, which may name no key.
      event.preventDefault()
      listener.over({ keep: true, back: true })
      return
    }
    const given = breaks ? '\n' : event.data ?? event.dataTransfer?.getData('text/plain') ?? ''
    const next = plain(given)
    const [start, end] = replacedBy(event)
    const value = readText(box)
    const room = most - (value.length - (end - start))
    if (next === given && next.length <= room) return
    event.preventDefault()
    const fits = cut(next, Math.max(0, room))
    // Nothing is written where nothing fits: what is written here is no step of
    // the browser's own undo, and takes the steps before it along.
    if (next && !fits) {
      tellFull(true)
      return
    }
    write(value.slice(0, start) + fits + value.slice(end))
    select(start + fits.length)
    typed()
    if (fits.length < next.length) tellFull(true)
  }, { signal })

  /**
   * What an insertion takes the place of: the range it names, as a corrected
   * word does, else what is selected. Chromium names none in plain text (161).
   */
  function replacedBy(event: InputEvent): [number, number] {
    const range = event.getTargetRanges()[0] ?? getSelection()!.getRangeAt(0)
    return [charactersOf(range.startContainer, range.startOffset), charactersOf(range.endContainer, range.endOffset)]
  }

  /** A place in the box as a number of its characters. */
  function charactersOf(container: Node, offset: number): number {
    const range = document.createRange()
    range.selectNodeContents(box)
    range.setEnd(container, offset)
    return Math.min(range.toString().length, readText(box).length)
  }

  box.addEventListener('input', () => {
    if (!composing) typed()
  }, { signal })
  box.addEventListener('compositionstart', () => {
    composing = true
    clearTimeout(pause)
  }, { signal })
  box.addEventListener('compositionend', (event) => {
    composing = false
    const value = readText(box)
    const excess = value.length - most
    if (excess > 0) {
      // Out of what was composed, which ends at the cursor, and never out of
      // the text around it.
      const { endContainer, endOffset } = getSelection()!.getRangeAt(0)
      const cursor = charactersOf(endContainer, endOffset)
      const kept = cut(value.slice(0, cursor), cursor - Math.min(excess, event.data.length))
      write(kept + value.slice(cursor))
      select(kept.length)
    }
    typed()
    if (excess > 0) tellFull(true)
  }, { signal })

  // At the document, where a private page's guard stops every key
  // (`app/private-preview/guard.ts`): none reaches the box there.
  document.addEventListener('keydown', (event) => {
    if (!(event.target instanceof Node && box.contains(event.target))) return
    // The page's own shortcuts are not for what is being typed.
    event.stopPropagation()
    if (!event.repeat) opening = false
    if (opening) {
      event.preventDefault()
      return
    }
    if (event.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      listener.over({ keep: false, back: true })
    }
    else if (event.key === 'Enter' && !multiline) {
      event.preventDefault()
      listener.over({ keep: true, back: true })
    }
  }, { capture: true, signal })
  box.addEventListener('blur', () => listener.over({ keep: true, back: false }), { signal })
  // The page may take the text away by itself (an offer that ends), and a box that is gone is not left.
  const watching = new MutationObserver(() => {
    if (!box.isConnected) listener.over({ keep: true, back: false })
  })
  watching.observe(document.body, { childList: true, subtree: true })

  return {
    mark,
    holds: target => target instanceof Node && box.contains(target),
    read: () => readText(box),
    close(back) {
      listening.abort()
      watching.disconnect()
      clearTimeout(pause)
      // Emptied, it keeps its line until the page draws what there is instead.
      if (!readText(box)) box.textContent = EMPTY_LINE
      for (const name of [BUILDER_CANVAS_EDITED_ATTRIBUTE, 'contenteditable', 'role', 'aria-label', 'aria-multiline', 'aria-placeholder']) box.removeAttribute(name)
      if (!back) return
      box.blur()
      if (before instanceof HTMLElement && before !== document.body && before.isConnected) before.focus({ preventScroll: true })
    },
    restore() {
      if (box.isConnected || mark.contains(box)) mark.replaceChildren(...own)
      for (const { element, display } of others) element.style.display = display
    },
  }
}
