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
  /** Whether files are being looked at, or the pictures drawn. */
  const busy = ref(false)

  const cuts = computed(() => cutReference(images.value))
  const items = computed<BuilderReferenceItem[]>(() => [
    ...images.value.map(({ id, name }, index) => ({ id, name, kind: 'image' as const, shown: cuts.value[index]!.shown })),
    ...(html.value ? [{ id: html.value.id, name: html.value.name, kind: 'html' as const }] : []),
  ])
  const empty = computed(() => items.value.length === 0)

  let left = new AbortController()
  onScopeDispose(() => left.abort())

  async function addImage(file: File): Promise<BuilderReferenceProblem | undefined> {
    if (images.value.length >= BUILDER_REFERENCE_CAPS.images) return 'tooManyImages'
    if (file.size > IMAGE_MOST_BYTES) return 'imageTooLarge'
    const { signal } = left
    const size = await measureReferenceImage(file)
    if (signal.aborted) return undefined
    if (!size?.width || !size.height) return 'imageBroken'
    if (size.width * size.height > IMAGE_MOST_PIXELS) return 'imageTooLarge'
    images.value = [...images.value, { id: crypto.randomUUID(), name: file.name, file, ...size }]
  }

  async function addHtml(file: File): Promise<BuilderReferenceProblem | undefined> {
    if (html.value) return 'oneHtml'
    if (file.size > BUILDER_REFERENCE_CAPS.htmlBytes) return 'htmlTooLarge'
    const { signal } = left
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

  function addOne(file: File): Promise<BuilderReferenceProblem | undefined> | BuilderReferenceProblem {
    if (IMAGE_TYPES.includes(file.type)) return addImage(file)
    return file.type === 'text/html' || HTML_NAME.test(file.name) ? addHtml(file) : 'kind'
  }

  /** Takes the files that can be sent, in their order, and says why of each other one. */
  async function add(files: readonly File[]): Promise<void> {
    if (busy.value || files.length === 0) return
    busy.value = true
    problems.value = []
    for (const file of files) {
      const problem = await addOne(file)
      if (problem) problems.value = [...problems.value, { name: file.name, problem }]
    }
    busy.value = false
  }

  function remove(id: string): void {
    images.value = images.value.filter(image => image.id !== id)
    if (html.value?.id === id) html.value = undefined
    problems.value = []
  }

  function clear(): void {
    left.abort()
    left = new AbortController()
    images.value = []
    html.value = undefined
    textsAreMine.value = false
    problems.value = []
  }

  /**
   * The design as it is sent, its pictures drawn now; nothing when one of
   * them cannot be drawn, which `problems` then says, or when it was let go.
   */
  async function prepare(): Promise<BuilderReference | undefined> {
    if (busy.value || empty.value) return undefined
    busy.value = true
    problems.value = []
    const { signal } = left
    try {
      const drawn: BuilderReference['images'] = []
      for (const [index, { file, name }] of images.value.entries()) {
        const tiles = await drawReferenceTiles(file, cuts.value[index]!.tiles, signal)
        if (signal.aborted) return undefined
        if (!tiles) {
          problems.value = [{ name, problem: 'imageBroken' }]
          return undefined
        }
        drawn.push(...tiles)
      }
      return { images: drawn, html: html.value?.text ?? '', textsAreMine: textsAreMine.value }
    }
    finally {
      busy.value = false
    }
  }

  return { items, textsAreMine, problems, busy, empty, add, remove, clear, prepare }
}
