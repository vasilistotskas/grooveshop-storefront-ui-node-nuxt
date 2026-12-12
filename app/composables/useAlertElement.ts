import type { AlertProps } from '@nuxt/ui'

/** An `alert` element's settings as its section receives them (`sectionProps`). */
export interface AlertElementProps {
  /** The part's node id, given by `sectionProps` for canvas marking. */
  nodeId?: string
  title?: string
  description?: string
  icon?: string
  color?: AlertProps['color']
  variant?: AlertProps['variant']
}

/** What a section's look draws an alert with where its element leaves a setting out. */
export interface AlertElementLook {
  color: NonNullable<AlertProps['color']>
  variant: NonNullable<AlertProps['variant']>
}

/** An alert as a section draws it. */
export interface AlertElement {
  title?: string
  description?: string
  icon?: string
  color: NonNullable<AlertProps['color']>
  variant: NonNullable<AlertProps['variant']>
  /** The merchant chose neither colour nor style: the look may dress it its own way. */
  ownLook: boolean
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `alert` elements one way for every section and design:
 * each setting the merchant set over the look's own. A hidden part (none
 * given), or one with neither a title nor a description, draws nothing.
 */
export function useAlertElement(): (part: AlertElementProps | undefined, look: AlertElementLook) => AlertElement | undefined {
  const mark = useBuilderPartMark()
  return (part, look) => part && (part.title || part.description)
    ? {
        ...(part.title && { title: part.title }),
        ...(part.description && { description: part.description }),
        ...(part.icon && { icon: part.icon }),
        color: part.color ?? look.color,
        variant: part.variant ?? look.variant,
        ownLook: part.color === undefined && part.variant === undefined,
        mark: mark(part),
      }
    : undefined
}
