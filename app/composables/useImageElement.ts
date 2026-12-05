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
  image?: ResolvedImageValue
  mobileImage?: ResolvedImageValue
  decorative: boolean
  link?: string
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `image` elements one way for every section and design:
 * its ready desktop and phone assets (`readyImage`), explicit decorative
 * choice, optional link as an address (`useLinkTo`), and canvas mark
 * (`useBuilderPartMark`). A hidden part (none given) or one with neither
 * picture ready draws nothing.
 */
export function useImageElement(): (slot: string, part: ImageElementProps | undefined) => ImageElement | undefined {
  const linkTo = useLinkTo()
  const mark = useBuilderPartMark()
  return (slot, part) => {
    if (!part) return undefined
    const image = readyImage(part.image)
    const mobileImage = readyImage(part.mobileImage)
    if (!image && !mobileImage) return undefined
    return {
      slot,
      ...(image && { image }),
      ...(mobileImage && { mobileImage }),
      decorative: !!part.decorative,
      ...(part.link && { link: linkTo(part.link) }),
      mark: mark(slot),
    }
  }
}
