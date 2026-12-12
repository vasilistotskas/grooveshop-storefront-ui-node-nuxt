import type { AvatarProps } from '@nuxt/ui'

/** An `avatar` element's settings as its section receives them (`sectionProps`), its picture resolved. */
export interface AvatarElementProps {
  /** The part's node id, given by `sectionProps` for canvas marking. */
  nodeId?: string
  src?: ResolvedImage
  alt?: string
  icon?: string
  text?: string
  color?: AvatarProps['color']
  size?: AvatarProps['size']
}

/** What a section's look draws an avatar with where its element leaves a setting out. */
export interface AvatarElementLook {
  color: NonNullable<AvatarProps['color']>
  size: NonNullable<AvatarProps['size']>
}

/** An avatar as a section draws it. */
export interface AvatarElement {
  /** The picture's path, when the asset is ready. */
  src?: string
  /** The description of the picture, else the asset's: also the initials the avatar falls back to. */
  alt?: string
  icon?: string
  text?: string
  color: NonNullable<AvatarProps['color']>
  size: NonNullable<AvatarProps['size']>
  /** The merchant chose no colour: the look may dress it its own way. */
  ownLook: boolean
  /** The merchant chose no size: the look may set its own. */
  ownSize: boolean
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `avatar` elements one way for every section and design:
 * each setting the merchant set over the look's own. The picture is drawn
 * when its asset is ready (`readyImage`); a deleted or unreadable one leaves
 * the icon, the text or the initials of the description, as Nuxt UI's avatar
 * falls back. A hidden part (none given), or one with none of the four,
 * draws nothing.
 */
export function useAvatarElement(): (part: AvatarElementProps | undefined, look: AvatarElementLook) => AvatarElement | undefined {
  const mark = useBuilderPartMark()
  return (part, look) => {
    if (!part) return undefined
    const picture = readyImage(part.src)
    const alt = part.alt || picture?.alt
    if (!picture && !part.icon && !part.text && !alt) return undefined
    return {
      ...(picture && { src: picture.path }),
      ...(alt && { alt }),
      ...(part.icon && { icon: part.icon }),
      ...(part.text && { text: part.text }),
      color: part.color ?? look.color,
      size: part.size ?? look.size,
      ownLook: part.color === undefined,
      ownSize: part.size === undefined,
      mark: mark(part),
    }
  }
}
