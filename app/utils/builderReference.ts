/**
 * How a design a person gives the assistant (pictures of a page) is cut into
 * what the gateway reads: tiles of at most `BUILDER_REFERENCE_CAPS.imageEdge`
 * pixels, at most `.images` of them over all the pictures, top to bottom.
 */

/** The pixels, as drawn, two tiles share, so that a line of text the cut goes through is whole in one of them. */
export const REFERENCE_TILE_OVERLAP = 64

/** The least a picture is drawn at, as a share of the width it could have, so that more of it fits: its small print stays readable. */
export const REFERENCE_LEAST_WIDTH = 0.8

/** A picture's size, in its own pixels. */
export interface ReferenceSize {
  width: number
  height: number
}

/** One tile: the rows of the picture it holds (its whole width), and the size it is drawn at. */
export interface ReferenceTile extends ReferenceSize {
  top: number
  rows: number
}

/** What is sent of one picture: its tiles, and the share of its height they reach (1 for all of it). */
export interface ReferenceCut {
  tiles: ReferenceTile[]
  shown: number
}

const { images: MOST_TILES, imageEdge: EDGE } = BUILDER_REFERENCE_CAPS
const STEP = EDGE - REFERENCE_TILE_OVERLAP

/** The height, as drawn, that `tiles` tiles reach. */
const reach = (tiles: number) => EDGE + (tiles - 1) * STEP
const tilesFor = (height: number) => height <= EDGE ? 1 : 1 + Math.ceil((height - EDGE) / STEP)

/**
 * The tiles of each of `pictures`. Every picture has one at least, and those
 * left go to the first that need more. A picture that still does not fit is
 * drawn narrower, down to `REFERENCE_LEAST_WIDTH`; what is past that is left
 * out at its bottom, which `shown` says. More pictures than there are tiles
 * is the caller's to refuse.
 */
export function cutReference(pictures: readonly ReferenceSize[]): ReferenceCut[] {
  let spare = MOST_TILES - pictures.length
  return pictures.map((picture) => {
    const widest = Math.min(1, EDGE / picture.width)
    const extra = Math.min(tilesFor(picture.height * widest) - 1, spare)
    spare -= extra
    const room = reach(1 + extra)
    const scale = Math.max(Math.min(widest, room / picture.height), widest * REFERENCE_LEAST_WIDTH)
    const width = Math.max(1, Math.round(picture.width * scale))
    const whole = Math.max(1, Math.round(picture.height * scale))
    const drawn = Math.min(room, whole)
    const tiles = Array.from({ length: tilesFor(drawn) }, (_, index) => {
      const height = Math.min(EDGE, drawn - index * STEP)
      return { top: index * STEP / scale, rows: height / scale, width, height }
    })
    return { tiles, shown: drawn / whole }
  })
}
