/**
 * How a design a person gives the assistant (pictures of a page) is cut into
 * what the gateway reads: tiles of at most `BUILDER_REFERENCE_CAPS.imageEdge`
 * pixels, at most `.images` of them over all the pictures, top to bottom.
 */

/** The pixels, as drawn, two tiles share, so that a line of text the cut goes through is whole in one of them. */
export const REFERENCE_TILE_OVERLAP = 64

/** The least a picture is drawn at, as a share of the width it could have, so that more of it fits: its small print stays readable. */
export const REFERENCE_LEAST_WIDTH = 0.8

/**
 * How many times as tall as it is wide a page is. A desk's page seldom passes
 * the first; past the second a phone-wide picture is taken for one drawn
 * narrow, as a phone draws it, where every part stands under the last one and
 * the letters are large for the picture's width. In between it is taken for
 * some of both.
 */
export const REFERENCE_PROPORTIONS = { desk: 6, phone: 8 } as const

/** The least pixels a page drawn narrow is given in width: one about 400 points wide keeps more than one and a half to a point. */
export const REFERENCE_NARROW_WIDTH = 640

/** Only a picture in the phone screenshot width band (excluding 1280, which is a common desktop width too) may be narrowed past `REFERENCE_LEAST_WIDTH`. */
export const REFERENCE_PHONE_MIN_WIDTH = 1080
export const REFERENCE_PHONE_MAX_WIDTH = 1320
export const REFERENCE_PHONE_EXCLUDED_WIDTH = 1280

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
/** The tiles a picture is worth: one that passes the last by no more than the overlap is narrowed by those few rows instead. */
const tilesWorth = (height: number) => tilesFor(height - REFERENCE_TILE_OVERLAP)

/** The least share of its size a picture is drawn at, `widest` being the most. */
function leastScale({ width, height }: ReferenceSize, widest: number): number {
  const { desk, phone } = REFERENCE_PROPORTIONS
  const least = widest * REFERENCE_LEAST_WIDTH
  if (width < REFERENCE_PHONE_MIN_WIDTH || width > REFERENCE_PHONE_MAX_WIDTH || width === REFERENCE_PHONE_EXCLUDED_WIDTH) return least
  const narrow = Math.min(1, Math.max(0, (height / width - desk) / (phone - desk)))
  return least - narrow * (least - Math.min(least, REFERENCE_NARROW_WIDTH / width))
}

/**
 * The tiles of each of `pictures`. Every picture has one at least, and those
 * left go to the first that need more. A picture that still does not fit is
 * drawn narrower, down to `leastScale`; what is past that is left out at its
 * bottom, which `shown` says. More pictures than there are tiles
 * is the caller's to refuse.
 */
export function cutReference(pictures: readonly ReferenceSize[]): ReferenceCut[] {
  let spare = MOST_TILES - pictures.length
  return pictures.map((picture) => {
    const widest = Math.min(1, EDGE / picture.width)
    const extra = Math.min(tilesWorth(picture.height * widest) - 1, spare)
    spare -= extra
    const room = reach(1 + extra)
    const scale = Math.max(Math.min(widest, room / picture.height), leastScale(picture, widest))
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
