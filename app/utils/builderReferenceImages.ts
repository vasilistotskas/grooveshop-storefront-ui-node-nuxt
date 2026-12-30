import type { DrawnTile, ReferenceDrawing } from '~/builder/referenceWorker'

/** A page's letters stay sharp in PNG; one full of photographs is too large in it. */
const TILE_FORMATS: readonly { type: BuilderReference['images'][number]['mediaType'], quality?: number }[] = [
  { type: 'image/png' },
  { type: 'image/jpeg', quality: 0.9 },
  { type: 'image/jpeg', quality: 0.7 },
]

/**
 * The size of a picture, read without drawing it: the browser needs only the
 * file's head for it. Nothing for a file it cannot read as a picture.
 */
export async function measureReferenceImage(file: File): Promise<ReferenceSize | undefined> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    const loaded = Promise.withResolvers<undefined>()
    image.onload = () => loaded.resolve(undefined)
    image.onerror = () => loaded.reject(new Error('not a picture'))
    image.src = url
    await loaded.promise
    return { width: image.naturalWidth, height: image.naturalHeight }
  }
  catch {
    return undefined
  }
  finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * The tiles of one picture, drawn in a worker of their own so that a large
 * one never holds the page; nothing when the picture cannot be drawn, or once
 * `signal` says that nobody waits for it.
 */
export function drawReferenceTiles(file: File, tiles: ReferenceTile[], signal: AbortSignal): Promise<BuilderReference['images'] | undefined> {
  const { promise, resolve } = Promise.withResolvers<BuilderReference['images'] | undefined>()
  const worker = new Worker(new URL('../builder/referenceWorker.ts', import.meta.url), { type: 'module' })
  const nothing = () => resolve(undefined)
  worker.onmessage = ({ data }: MessageEvent<DrawnTile[] | undefined>) => {
    const images = ZodBuilderReference.shape.images.safeParse(data)
    resolve(images.success ? images.data : undefined)
  }
  worker.onerror = nothing
  signal.addEventListener('abort', nothing, { once: true })
  if (signal.aborted) nothing()
  worker.postMessage({ file, tiles, formats: TILE_FORMATS, maxBytes: BUILDER_REFERENCE_CAPS.imageBytes } satisfies ReferenceDrawing)
  return promise.finally(() => {
    signal.removeEventListener('abort', nothing)
    worker.terminate()
  })
}
