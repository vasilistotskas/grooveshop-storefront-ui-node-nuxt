import type { ButtonProps } from '@nuxt/ui'

/** A `button` element's settings as its section receives them (`sectionProps`), its link already the address it goes to. */
export interface ButtonElementProps {
  label?: string
  to?: string
  color?: ButtonProps['color']
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  icon?: string
}

/** What a section's look draws a button with where its element leaves a setting out. */
export interface ButtonElementLook {
  color: NonNullable<ButtonProps['color']>
  variant: NonNullable<ButtonProps['variant']>
  size: NonNullable<ButtonProps['size']>
}

/** A button as a section draws it. */
export interface ButtonElement {
  slot: string
  label: string
  to: string
  color: NonNullable<ButtonProps['color']>
  variant: NonNullable<ButtonProps['variant']>
  size: NonNullable<ButtonProps['size']>
  icon?: string
  /** The merchant chose neither colour nor style: the look may dress it its own way (an accent shade, an arrow). */
  ownLook: boolean
  /** The merchant chose no size: the look may set its own type and padding (a phone's narrower button). */
  ownSize: boolean
  /** Marks the part on the editor's preview (`useBuilderPartMark`). */
  mark: Record<string, string>
}

/**
 * Reads a section's `button` elements one way for every section and design:
 * each setting the merchant set over the look's own, and nothing for a button
 * without both a label and a link (it has nowhere to go), as the section's
 * buttons always behaved.
 */
export function useButtonElement(): (slot: string, part: ButtonElementProps | undefined, look: ButtonElementLook) => ButtonElement | undefined {
  const linkTo = useLinkTo()
  const mark = useBuilderPartMark()
  return (slot, part, look) => part?.label && part.to
    ? {
        slot,
        label: part.label,
        to: linkTo(part.to),
        color: part.color ?? look.color,
        variant: part.variant ?? look.variant,
        size: part.size ?? look.size,
        ...(part.icon && { icon: part.icon }),
        ownLook: part.color === undefined && part.variant === undefined,
        ownSize: part.size === undefined,
        mark: mark(slot),
      }
    : undefined
}
