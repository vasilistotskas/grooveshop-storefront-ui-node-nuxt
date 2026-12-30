/** The formats a picture of a design may come in: the browser draws each again in one the gateway reads. */
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const HTML_NAME = /\.html?$/i

/** What the file dialog and the drop area take. */
export const BUILDER_REFERENCE_ACCEPT = [...IMAGE_TYPES, 'text/html', '.html', '.htm'].join(',')

/** The most bytes and pixels of a picture the browser is asked to open: past them a phone or an old laptop runs out of memory. */
const IMAGE_MOST_BYTES = 50 * 1024 * 1024
const IMAGE_MOST_PIXELS = 64_000_000

/** Why a file is not taken, or a picture not sent. */
export type BuilderReferenceProblem = 'kind' | 'tooManyImages' | 'oneHtml' | 'imageTooLarge' | 'imageBroken' | 'htmlTooLarge' | 'htmlEncoding' | 'htmlEmpty'

interface Attached {
  id: string
  name: string
}

interface AttachedImage extends Attached, ReferenceSize {
  file: File
}

/** One file of the design as the person sees it. */
export type BuilderReferenceItem = Attached & ({ kind: 'html' } | {
  kind: 'image'
  /** The share of its height that is sent, from its top. */
  shown: number
})

/**
 * A design a person gives the assistant to plan a page from: up to
 * `BUILDER_REFERENCE_CAPS.images` pictures of it and one HTML file. Both
 * places that take one (the assistant's panel, "New page") hold it here and
 * draw it with `Builder/ReferenceField.vue`.
 *
 * A file is checked as it is added, so the person knows before anything is
 * sent what will not be: a file that is refused, with why, and the bottom of
 * a picture too tall for the caps. The pictures are drawn only by `prepare`.
 * The HTML is text from start to end: nothing of it is ever drawn.
 */
export function useBuilderReference() {
  const images = shallowRef<AttachedImage[]>([])
  const html = shallowRef<Attached & { text: string }>()
  const textsAreMine = ref(false)
  const problems = shallowRef<{ name: string, problem: BuilderReferenceProblem }[]>([])
  const drawing = ref(false)
  /** How many times files were given that are not all looked at yet. */
  const waiting = ref(0)
  /** Whether files are being looked at, or the pictures drawn. */
  const busy = computed(() => drawing.value || waiting.value > 0)

  const cuts = computed(() => cutReference(images.value))
  const items = computed<BuilderReferenceItem[]>(() => [
    ...images.value.map(({ id, name }, index) => ({ id, name, kind: 'image' as const, shown: cuts.value[index]!.shown })),
    ...(html.value ? [{ id: html.value.id, name: html.value.name, kind: 'html' as const }] : []),
  ])
  const empty = computed(() => items.value.length === 0)

  /** Ends when the design is let go: what was still being looked at then is not taken. */
  let left = new AbortController()
  /** Ends when nobody waits for the pictures being drawn any more. */
  let drawn = new AbortController()
  onScopeDispose(() => {
    left.abort()
    drawn.abort()
  })

  async function addImage(file: File, signal: AbortSignal): Promise<BuilderReferenceProblem | undefined> {
    if (images.value.length >= BUILDER_REFERENCE_CAPS.images) return 'tooManyImages'
    if (file.size > IMAGE_MOST_BYTES) return 'imageTooLarge'
    const size = await measureReferenceImage(file)
    if (signal.aborted) return undefined
    if (!size?.width || !size.height) return 'imageBroken'
    if (size.width * size.height > IMAGE_MOST_PIXELS) return 'imageTooLarge'
    images.value = [...images.value, { id: crypto.randomUUID(), name: file.name, file, ...size }]
  }

  async function addHtml(file: File, signal: AbortSignal): Promise<BuilderReferenceProblem | undefined> {
    if (html.value) return 'oneHtml'
    if (file.size > BUILDER_REFERENCE_CAPS.htmlBytes) return 'htmlTooLarge'
    let text: string
    try {
      // Another encoding read as UTF-8 would be sent as nonsense, Greek first of all.
      text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    }
    catch {
      return 'htmlEncoding'
    }
    if (signal.aborted) return undefined
    if (text.trim() === '') return 'htmlEmpty'
    html.value = { id: crypto.randomUUID(), name: file.name, text }
  }

  function addOne(file: File, signal: AbortSignal): Promise<BuilderReferenceProblem | undefined> | BuilderReferenceProblem {
    if (IMAGE_TYPES.includes(file.type)) return addImage(file, signal)
    return file.type === 'text/html' || HTML_NAME.test(file.name) ? addHtml(file, signal) : 'kind'
  }

  let looked: Promise<void> = Promise.resolve()

  async function look(files: readonly File[], signal: AbortSignal): Promise<void> {
    for (const file of files) {
      if (signal.aborted) return
      const problem = await addOne(file, signal)
      if (problem && !signal.aborted) problems.value = [...problems.value, { name: file.name, problem }]
    }
  }

  /**
   * Takes the files that can be sent, in their order, and says why of each
   * other one. Files given while others are looked at wait for them: one drop
   * comes in two parts, what the field's kinds refuse and the rest.
   */
  function add(files: readonly File[]): Promise<void> {
    if (files.length === 0) return looked
    if (waiting.value === 0) problems.value = []
    waiting.value++
    const { signal } = left
    looked = looked.then(() => look(files, signal)).finally(() => waiting.value--)
    return looked
  }

  function remove(id: string): void {
    images.value = images.value.filter(image => image.id !== id)
    if (html.value?.id === id) html.value = undefined
    problems.value = []
  }

  /** Ends the drawing under way, if any: `prepare` gives nothing, and the files stay. */
  function stop(): void {
    drawn.abort()
  }

  function clear(): void {
    stop()
    left.abort()
    left = new AbortController()
    images.value = []
    html.value = undefined
    textsAreMine.value = false
    problems.value = []
  }

  /**
   * The design as it is sent, its pictures drawn now; nothing when one of
   * them cannot be drawn, which `problems` then says, or when it was stopped.
   */
  async function prepare(): Promise<BuilderReference | undefined> {
    if (drawing.value) return undefined
    drawing.value = true
    drawn = new AbortController()
    const { signal } = drawn
    try {
      if (waiting.value === 0) problems.value = []
      await looked
      if (signal.aborted || empty.value || problems.value.length > 0) return undefined
      const parts: BuilderReference['images'] = []
      for (const [index, { file, name }] of images.value.entries()) {
        const tiles = await drawReferenceTiles(file, cuts.value[index]!.tiles, signal)
        if (signal.aborted) return undefined
        if (!tiles) {
          problems.value = [{ name, problem: 'imageBroken' }]
          return undefined
        }
        parts.push(...tiles)
      }
      return { images: parts, html: html.value?.text ?? '', textsAreMine: textsAreMine.value }
    }
    finally {
      drawing.value = false
    }
  }

  return { items, textsAreMine, problems, busy, empty, add, remove, stop, clear, prepare }
}
