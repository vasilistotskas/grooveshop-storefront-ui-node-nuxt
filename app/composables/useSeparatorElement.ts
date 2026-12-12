import type { SeparatorProps } from '@nuxt/ui'

/** A `separator` element's settings as its section receives them (`sectionProps`). */
export interface SeparatorElementProps {
  /** The part's node id, given by `sectionProps` for canvas marking. */
  nodeId?: string
  label?: string
  icon?: string
  color?: SeparatorProps['color']
  size?: SeparatorProps['size']
  type?: SeparatorProps['type']
  orientation?: SeparatorProps['orientation']
  position?: SeparatorProps['position']
}

/** What a section's look draws a separator with where its element leaves a setting out. */
export interface SeparatorElementLook {
  color: NonNullable<SeparatorProps['color']>
  size: NonNullable<SeparatorProps['size']>
  type: NonNullable<SeparatorProps['type']>
  orientation: NonNullable<SeparatorProps['orientation']>
  position: NonNullable<SeparatorProps['position']>
}

/** A separator as a section draws it. */
export interface SeparatorElement {
  label?: string
  icon?: string
  color: NonNullable<SeparatorProps['color']>
  size: NonNullable<SeparatorProps['size']>
  type: NonNullable<SeparatorProps['type']>
  orientation: NonNullable<SeparatorProps['orientation']>
  position: NonNullable<SeparatorProps['position']>
  /** The merchant chose neither colour nor line style: the look may dress it its own way. */
  ownLook: boolean
  /** The merchant chose no thickness: the look may set its own. */
  ownSize: boolean
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `separator` elements one way for every section and
 * design: each setting the merchant set over the look's own. A hidden part
 * (none given) draws nothing; one with no setting is the plain line.
 */
export function useSeparatorElement(): (part: SeparatorElementProps | undefined, look: SeparatorElementLook) => SeparatorElement | undefined {
  const mark = useBuilderPartMark()
  return (part, look) => part
    ? {
        ...(part.label && { label: part.label }),
        ...(part.icon && { icon: part.icon }),
        color: part.color ?? look.color,
        size: part.size ?? look.size,
        type: part.type ?? look.type,
        orientation: part.orientation ?? look.orientation,
        position: part.position ?? look.position,
        ownLook: part.color === undefined && part.type === undefined,
        ownSize: part.size === undefined,
        mark: mark(part),
      }
    : undefined
}
