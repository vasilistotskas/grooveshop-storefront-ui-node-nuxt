import type { ImageElement } from '~/composables/useImageElement'

/**
 * The image a section component draws from a `media` ref setting
 * (`ResolvedImage`), or `undefined` when there is none to draw: the asset is
 * gone (`missing`), could not be read (`failed`) or was never chosen. The
 * component then draws what it draws with no image, so a deleted asset never
 * takes a section with it.
 */
export function readyImage(image: ResolvedImage | undefined): ResolvedAsset | undefined {
  return image?.status === 'ok' ? image.value : undefined
}

/**
 * The picture an `image` part shows on this device, by the rule every hero
 * follows: a phone or tablet shows `mobileImage` when it is ready, since a
 * phone frames a hero differently from a desk; anything else, and a phone with
 * no phone version, shows `image`.
 */
export function imagePartShown(
  element: ImageElement | undefined,
  phone: boolean,
): ResolvedAsset | undefined {
  const mobile = phone ? element?.mobileImage : undefined
  return (mobile?.path ? mobile : undefined) ?? element?.image
}

/**
 * The description of an `image` part's picture: `''` when the operator marked
 * it decorative (an explicit choice: an empty description alone never means
 * it), else the shown picture's, else the desk picture's, else `fallback`
 * (the hero's heading).
 */
export function imagePartAlt(
  element: ImageElement | undefined,
  shown: ResolvedAsset | undefined,
  fallback: string,
): string {
  return element?.decorative ? '' : shown?.alt || element?.image?.alt || fallback
}

/**
 * The size and crop a section asks for with a picture it shows whole (`imageFit: 'whole'`), or
 * under its text (`wide`): the file's own size, so its box has its proportions
 * before it loads, and as wide as the room it is given. `undefined` for a
 * picture cropped in its usual place, whose section names its own shape.
 */
export function pictureBox(shown: ResolvedAsset, whole: boolean, wide: boolean): { width?: number, height?: number, fit?: 'cover', sizes: string } | undefined {
  const sizes = wide ? 'xs:100vw sm:100vw md:100vw lg:100vw xl:100vw xxl:1376px' : 'xs:100vw sm:100vw md:50vw lg:50vw xl:50vw xxl:664px'
  if (whole) return { width: shown.width, height: shown.height, sizes }
  return wide ? { width: 1280, height: 720, fit: 'cover', sizes } : undefined
}
