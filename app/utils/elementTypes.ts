/** The settings of each element as its section receives them (`sectionProps`): the types of `elementRegistry`. */
export interface ElementParts {
  badge: BadgeElementProps
  separator: SeparatorElementProps
  alert: AlertElementProps
  avatar: AvatarElementProps
  button: ButtonElementProps
  image: ImageElementProps
}

/** What a section's look gives each element where its part leaves a setting out. */
export interface ElementLooks {
  badge: BadgeElementLook
  separator: SeparatorElementLook
  alert: AlertElementLook
  avatar: AvatarElementLook
  button: ButtonElementLook
  /** A picture takes the room it is given: nothing of a look to dress. */
  image: undefined
}

export type ElementType = keyof ElementParts

/** One element of an `element_group`, as `sectionProps` hands it (`itemList`): its type and its part. */
export type ElementItem = { [T in ElementType]: { type: T, part: ElementParts[T] } }[ElementType]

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
export const ELEMENT_GROUP_LOOKS: ElementLooks = {
  badge: { color: 'secondary', variant: 'subtle', size: 'lg' },
  separator: { color: 'neutral', size: 'xs', type: 'solid', orientation: 'horizontal', position: 'center' },
  alert: { color: 'secondary', variant: 'subtle' },
  avatar: { color: 'neutral', size: 'xl' },
  button: { color: 'secondary', variant: 'outline', size: 'lg' },
  image: undefined,
}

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
