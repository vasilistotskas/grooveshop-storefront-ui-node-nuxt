import type { ElementStyle } from '~~/shared/builder/nuxt-ui/style'
import type { ButtonProps } from '@nuxt/ui'

/** A `button` element's settings as its section receives them (`sectionProps`), its link already the address it goes to. */
export interface ButtonElementProps {
  /** The part's node id, given by `sectionProps` for canvas marking. */
  nodeId?: string
  label?: string
  to?: string
  /** What it does instead of following a link. */
  action?: ButtonElementAction
  color?: ButtonProps['color']
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  icon?: string
  /** The rest of what a merchant sets of a `UButton` (`shared/builder/nuxt-ui`), as `settingProps` reads it. */
  style?: ElementStyle
  [setting: string]: unknown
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
export type ButtonElementGiven
  = | { label: string, to: string }
    // The button of something that opens where it stands: what holds it says what a press does.
    | { opens: true }

/** A button as a section draws it. */
export interface ButtonElement {
  /** Always there for a link; left out by an action whose merchant wrote none, which has words of its own. */
  label?: string
  /** Where a link goes. */
  to?: string
  /** What it does instead of following a link, ready to run. */
  action?: ReadyButtonAction
  color: NonNullable<ButtonProps['color']>
  variant: NonNullable<ButtonProps['variant']>
  size: NonNullable<ButtonProps['size']>
  icon?: string
  /** The merchant chose neither colour nor style: the look may dress it its own way (an accent shade, an arrow). */
  ownLook: boolean
  /** The look may end it with an arrow: it leads somewhere, and is dressed the look's own way. */
  arrow: boolean
  /** The merchant chose no size: the look may set its own type and padding (a phone's narrower button). */
  ownSize: boolean
  /**
   * What else the merchant set of the button (its width, an icon at its end, a
   * picture, its style), if anything: `PageSection/Button` puts it over
   * whatever the section passes besides.
   */
  more?: UiPart
  /** Marks the part on the editor's preview (`useBuilderMark`). */
  mark: Record<string, string>
}

/** The settings a button's drawing names one by one, and its id. */
const NAMED: ReadonlySet<string> = new Set(['nodeId', 'label', 'to', 'action', 'color', 'variant', 'size', 'icon'])

/** What the merchant set of a button beside those; nothing when they set none. */
function moreOf(part: ButtonElementProps): UiPart | undefined {
  const more = Object.entries(part).filter(([name, value]) => !NAMED.has(name) && value !== undefined)
  return more.length > 0 ? Object.fromEntries(more) : undefined
}

/**
 * Reads a section's `button` elements one way for every section and design:
 * each setting the merchant set over the look's own. A hidden part (none
 * given) draws nothing. A label or link left empty is the section's own where
 * it gives one (`given`): a band's "see all" always led somewhere. Without one,
 * a button lacking either has nowhere to go and draws nothing, as the hero's
 * buttons always behaved.
 *
 * A button with an action (`PageSection/Button` runs it) needs no link, and none
 * is given to it: with nothing to act on (`readyButtonAction`) it draws nothing,
 * never the section's own link under the merchant's words. One that sells a
 * product nobody can buy is drawn as every buy button then is, neutral and
 * subtle, whatever colour was chosen.
 */
export function useButtonElement(): (part: ButtonElementProps | undefined, look: ButtonElementLook, given?: ButtonElementGiven) => ButtonElement | undefined {
  const linkTo = useLinkTo()
  const mark = useBuilderMark()
  const onCanvas = useBuilderSurface() === 'canvas'
  return (part, look, given) => {
    if (!part) return undefined
    // On the editor's preview a button whose window is gone says so in its place.
    const action = part.action && (readyButtonAction(part.action) ?? (onCanvas && part.action.kind === 'openWindow' ? { kind: part.action.kind, window: undefined } : undefined))
    if (part.action && !action) return undefined
    const opens = given !== undefined && 'opens' in given
    const own = given !== undefined && 'to' in given ? given : undefined
    const label = part.label || (action ? undefined : own?.label)
    const to = action || opens ? undefined : part.to ? linkTo(part.to) : own?.to
    if (!action && !(label && (to || opens))) return undefined
    const soldOut = action?.kind === 'addToCart' && isSoldOut(action.product)
    const more = moreOf(part)
    const ownLook = part.color === undefined && part.variant === undefined && !soldOut
    return {
      ...(label && { label }),
      ...(to && { to }),
      ...(action && { action }),
      color: soldOut ? 'neutral' : part.color ?? look.color,
      variant: soldOut ? 'subtle' : part.variant ?? look.variant,
      size: part.size ?? look.size,
      ...(part.icon && { icon: part.icon }),
      ownLook,
      arrow: ownLook && !action && !opens,
      ownSize: part.size === undefined,
      ...(more && { more }),
      mark: mark(part),
    }
  }
}
