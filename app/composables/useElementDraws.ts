/**
 * Whether an element has something to draw: a badge with neither label nor
 * icon, a button or a link without both its label and where it leads, a picture none of this
 * device's shows (`imagePartShown`), a card with no words and nothing in it
 * that draws, a list with no item that draws (`item`; a table needs both a
 * column and a row), a ring none of whose numbers is more than zero, an
 * element its visitor closed, draw nothing. A place whose only element is such a one is no
 * place, so a section that offers a slot is the page it was until an element
 * is given something to show.
 */
export function useElementDraws() {
  const button = useButtonElement()
  const image = useImageElement()
  const { isMobileOrTablet } = useDevice()
  const { isClosed } = useClosedElements()

  /** Whether an element or an item of its list has all it cannot be drawn without, and something to show. */
  const holds = ({ needs, requires }: Pick<UiListBinding, 'needs' | 'requires'>, part: UiPart): boolean =>
    !requires?.some(name => !hasContent(part[name]))
    && (needs === 'always' || needs.some(name => hasContent(part[name])) || (part.elements ?? []).some(draws))

  const draws = ({ type, part }: ElementItem): boolean => {
    if (isClosed(part)) return false
    switch (type) {
      case 'button': return !!button(part, ELEMENT_GROUP_LOOKS.button)
      case 'image': return !!imagePartShown(image(part), isMobileOrTablet.value)
      case 'text': return hasVisibleContent(part.content as string | undefined)
      default: {
        const binding = UI_BINDINGS[type]
        if (!binding) return false
        if (type === 'chart' && part.type === 'donut' && !(part.data as UiPart[] | undefined)?.some(point => hasContent(point.label) && ringShare(part, point))) return false
        return holds(binding, part)
          || (!!binding.lists && binding.lists.every(list => (part[list.prop] as UiPart[] | undefined ?? []).some(item => holds(list, item))))
          || Object.keys(binding.slots ?? {}).some(slot => ((part[slot] as UiPart | undefined)?.elements ?? []).some(draws))
      }
    }
  }
  return Object.assign(draws, { item: holds })
}
