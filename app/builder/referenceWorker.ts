import type { ReferenceTile } from '~/utils/builderReference'

/**
 * Draws the tiles of one picture off the page's thread
 * (`drawReferenceTiles`) and answers them as the gateway takes an image. What
 * is sent is only what was drawn: nothing else the file carried (where and
 * with which camera it was taken) is in it.
 *
 * A worker is a bundle of its own, so it imports no code, only types: all it
 * needs is in the message.
 */
export interface ReferenceDrawing {
  file: File
  tiles: ReferenceTile[]
  /** The ways a tile may be written, tried in turn until one is small enough. */
  formats: readonly { type: string, quality?: number }[]
  /** The most bytes a tile may be. */
  maxBytes: number
}

export interface DrawnTile {
  mediaType: string
  /** The image in base64. */
  data: string
}

async function written(canvas: OffscreenCanvas, { formats, maxBytes }: ReferenceDrawing): Promise<Blob> {
  for (const format of formats) {
    const blob = await canvas.convertToBlob(format)
    if (blob.size <= maxBytes) return blob
  }
  throw new Error('no format writes the tile small enough')
}

const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).split(',')[1]!)
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})

async function draw(drawing: ReferenceDrawing): Promise<DrawnTile[]> {
  const picture = await createImageBitmap(drawing.file)
  const drawn: DrawnTile[] = []
  for (const { top, rows, width, height } of drawing.tiles) {
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')!
    // As the gateway lays a see-through pixel: on white.
    context.fillStyle = 'white'
    context.fillRect(0, 0, width, height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(picture, 0, top, picture.width, rows, 0, 0, width, height)
    const blob = await written(canvas, drawing)
    drawn.push({ mediaType: blob.type, data: await base64(blob) })
  }
  return drawn
}

self.onmessage = ({ data }: MessageEvent<ReferenceDrawing>) => {
  draw(data).then(
    tiles => self.postMessage(tiles),
    () => self.postMessage(undefined),
  )
}
