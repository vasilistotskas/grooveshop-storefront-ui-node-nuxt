/** The settings of each element as its section receives them (`sectionProps`): the types of `elementRegistry`. */
export interface ElementParts {
  badge: BadgeElementProps
  separator: SeparatorElementProps
  alert: AlertElementProps
  avatar: AvatarElementProps
}

/** What a section's look gives each element where its part leaves a setting out. */
export interface ElementLooks {
  badge: BadgeElementLook
  separator: SeparatorElementLook
  alert: AlertElementLook
  avatar: AvatarElementLook
}

export type ElementType = keyof ElementParts
