/** What a section's look gives an element where its part leaves a setting out: props of its component. */
export type ElementLook = Readonly<Record<string, string>>

/** A look for each type a place dresses; any other type is dressed by the design alone. */
export type ElementLooks = Readonly<Record<string, ElementLook>> & { button: ButtonElementLook }

/** An `element_group` part as its section receives it (`sectionProps`). */
export interface ElementGroupProps {
  /** The part's node id, given by `sectionProps` for canvas marking. */
  nodeId?: string
  elements?: ElementItem[]
}

/**
 * What an open slot dresses each element type with where the merchant chose
 * nothing: the store's secondary colour, a subtle fill, a size to read at a
 * glance. A section whose ground is not the page's holds the slot in the
 * scheme of that ground instead (`colorSchemeClass`), so the same looks read on
 * it as on a band of the page.
 */
export const ELEMENT_GROUP_LOOKS = {
  badge: { color: 'secondary', variant: 'subtle', size: 'lg' },
  separator: { color: 'neutral', size: 'xs', type: 'solid', orientation: 'horizontal', position: 'center' },
  alert: { color: 'secondary', variant: 'subtle' },
  avatar: { color: 'neutral', size: 'xl' },
  button: { color: 'secondary', variant: 'outline', size: 'lg' },
} as const satisfies ElementLooks

/**
 * The same on a card in a tint of the store's primary colour (`features_grid`
 * in its magazine look): neutral, on a ground of their own. The accent as text,
 * or washed over the tint, falls under 4.5:1 there.
 */
export const TINTED_CARD_LOOKS: ElementLooks = {
  ...ELEMENT_GROUP_LOOKS,
  alert: { color: 'neutral', variant: 'outline' },
  button: { color: 'neutral', variant: 'outline', size: 'lg' },
}

/** In a free section a button is the section's own step, not an extra beside one: solid, in the store's main colour. */
export const FREE_LOOKS: ElementLooks = {
  ...ELEMENT_GROUP_LOOKS,
  button: { color: 'primary', variant: 'solid', size: 'lg' },
}
