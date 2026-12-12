import type { BadgeProps } from '@nuxt/ui'

/** A `badge` element's settings as its section receives them (`sectionProps`). */
export interface BadgeElementProps {
  /** The part's node id, given by `sectionProps` for canvas marking. */
  nodeId?: string
  label?: string
  color?: BadgeProps['color']
  variant?: BadgeProps['variant']
  size?: BadgeProps['size']
  icon?: string
  trailing?: boolean
}

/** What a section's look draws a badge with where its element leaves a setting out. */
export interface BadgeElementLook {
  color: NonNullable<BadgeProps['color']>
  variant: NonNullable<BadgeProps['variant']>
  size: NonNullable<BadgeProps['size']>
}

/** A badge as a section draws it. */
export interface BadgeElement {
  label?: string
  icon?: string
  color: NonNullable<BadgeProps['color']>
  variant: NonNullable<BadgeProps['variant']>
  size: NonNullable<BadgeProps['size']>
  trailing: boolean
  /** The merchant chose neither colour nor style: the look may dress it its own way. */
  ownLook: boolean
  /** The merchant chose no size: the look may set its own type and padding. */
  ownSize: boolean
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `badge` elements one way for every section and design:
 * each setting the merchant set over the look's own. A hidden part (none
 * given), or one with neither a label nor an icon, draws nothing.
 */
export function useBadgeElement(): (part: BadgeElementProps | undefined, look: BadgeElementLook) => BadgeElement | undefined {
  const mark = useBuilderPartMark()
  return (part, look) => part && (part.label || part.icon)
    ? {
        ...(part.label && { label: part.label }),
        ...(part.icon && { icon: part.icon }),
        color: part.color ?? look.color,
        variant: part.variant ?? look.variant,
        size: part.size ?? look.size,
        trailing: !!part.trailing,
        ownLook: part.color === undefined && part.variant === undefined,
        ownSize: part.size === undefined,
        mark: mark(part),
      }
    : undefined
}
