/**
 * The elements of an open slot (`PageSection/ElementGroup`) that draw
 * something: a badge with neither label nor icon, an alert with neither title
 * nor description, a button without both its label and its link, an avatar
 * with nothing to show, an image with no picture shown on this device
 * (`imagePartShown`: a phone-only picture shows on a phone or tablet, not on a
 * desk) draw nothing, each by its own `use<Type>Element` reader, so a section whose only content is such an
 * element is no band, and the slot is no box. In the order the merchant gave
 * them.
 */
export function useElementGroup(): (group: ElementGroupProps | undefined) => ElementItem[] {
  const badge = useBadgeElement()
  const separator = useSeparatorElement()
  const alert = useAlertElement()
  const avatar = useAvatarElement()
  const button = useButtonElement()
  const image = useImageElement()
  const { isMobileOrTablet } = useDevice()

  const draws = (item: ElementItem): boolean => {
    switch (item.type) {
      case 'badge': return !!badge(item.part, ELEMENT_GROUP_LOOKS.badge)
      case 'separator': return !!separator(item.part, ELEMENT_GROUP_LOOKS.separator)
      case 'alert': return !!alert(item.part, ELEMENT_GROUP_LOOKS.alert)
      case 'avatar': return !!avatar(item.part, ELEMENT_GROUP_LOOKS.avatar)
      case 'button': return !!button(item.part, ELEMENT_GROUP_LOOKS.button)
      case 'image': return !!imagePartShown(image(item.part), isMobileOrTablet.value)
    }
  }
  return group => (group?.elements ?? []).filter(draws)
}
