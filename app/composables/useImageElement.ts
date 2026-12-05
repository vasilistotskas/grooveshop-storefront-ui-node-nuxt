/** An `image` element's settings as its section receives them (`sectionProps`), its refs resolved. */
export interface ImageElementProps {
  image?: ResolvedImage
  mobileImage?: ResolvedImage
  decorative?: boolean
  link?: string
}

/** An image as a section draws it. */
export interface ImageElement {
  slot: string
  image: ResolvedImageValue
  mobileImage?: ResolvedImageValue
  decorative: boolean
  link?: string
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `image` elements one way for every section and design:
 * its ready desktop asset (`readyImage`), optional ready phone asset,
 * explicit decorative choice, optional link as an address (`useLinkTo`), and
 * canvas mark (`useBuilderPartMark`). A hidden part (none given) or one
 * without a ready desktop picture draws nothing.
 */
export function useImageElement(): (slot: string, part: ImageElementProps | undefined) => ImageElement | undefined {
  const linkTo = useLinkTo()
  const mark = useBuilderPartMark()
  return (slot, part) => {
    const image = readyImage(part?.image)
    if (!part || !image) return undefined
    const mobileImage = readyImage(part.mobileImage)
    return {
      slot,
      image,
      ...(mobileImage && { mobileImage }),
      decorative: !!part.decorative,
      ...(part.link && { link: linkTo(part.link) }),
      mark: mark(slot),
    }
  }
}
