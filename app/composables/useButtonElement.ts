import type { ButtonProps } from '@nuxt/ui'

/** A `button` element's settings as its section receives them (`sectionProps`), its link already the address it goes to. */
export interface ButtonElementProps {
  /** The part's node id, given by `sectionProps` for canvas marking. */
  nodeId?: string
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

/**
 * What a section gives a button whose element leaves its label or its link
 * empty: the section's own wording, and where it goes, already as an address
 * (a band's "All products" and the listing it shows).
 */
export interface ButtonElementGiven {
  label: string
  to: string
}

/** A button as a section draws it. */
export interface ButtonElement {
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
 * each setting the merchant set over the look's own. A hidden part (none
 * given) draws nothing. A label or link left empty is the section's own where
 * it gives one (`given`): a band's "see all" always led somewhere. Without one,
 * a button lacking either has nowhere to go and draws nothing, as the hero's
 * buttons always behaved.
 */
export function useButtonElement(): (part: ButtonElementProps | undefined, look: ButtonElementLook, given?: ButtonElementGiven) => ButtonElement | undefined {
  const linkTo = useLinkTo()
  const mark = useBuilderPartMark()
  return (part, look, given) => {
    const label = part?.label || given?.label
    const to = part?.to ? linkTo(part.to) : given?.to
    return part && label && to
      ? {
          label,
          to,
          color: part.color ?? look.color,
          variant: part.variant ?? look.variant,
          size: part.size ?? look.size,
          ...(part.icon && { icon: part.icon }),
          ownLook: part.color === undefined && part.variant === undefined,
          ownSize: part.size === undefined,
          mark: mark(part),
        }
      : undefined
  }
}
