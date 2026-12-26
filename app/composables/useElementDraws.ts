/**
 * Whether an element has something to draw: a badge with neither label nor
 * icon, a button or a link without both its label and where it leads, a picture none of this
 * device's shows (`imagePartShown`), a card with no words and nothing in it
 * that draws, a row of logos with neither a picture nor an icon in any, an
 * element its visitor closed, draw nothing. A place whose only element is such a one is no
 * place, so a section that offers a slot is the page it was until an element
 * is given something to show.
 */
export function useElementDraws(): (item: ElementItem) => boolean {
  const button = useButtonElement()
  const image = useImageElement()
  const { isMobileOrTablet } = useDevice()
  const { isClosed } = useClosedElements()

  const draws = ({ type, part }: ElementItem): boolean => {
    if (isClosed(part)) return false
    switch (type) {
      case 'button': return !!button(part, ELEMENT_GROUP_LOOKS.button)
      case 'image': return !!imagePartShown(image(part), isMobileOrTablet.value)
      case 'text': return hasVisibleContent(part.content as string | undefined)
      case 'page_logos': return (part.items as UiPart[] | undefined ?? []).some(logoDraws)
      default: {
        const binding = UI_BINDINGS[type]
        if (!binding || binding.requires?.some(name => !hasContent(part[name]))) return false
        return binding.needs === 'always'
          || binding.needs.some(name => hasContent(part[name]))
          || (part.elements ?? []).some(draws)
          || Object.keys(binding.slots ?? {}).some(slot => ((part[slot] as UiPart | undefined)?.elements ?? []).some(draws))
      }
    }
  }
  return draws
}
