/** Drawn from the numbers in them. */
const FROM_NUMBERS: ReadonlySet<string> = new Set(['chart', 'progress_group'])

/**
 * Whether an element has something to draw: a badge with neither label nor
 * icon, a button or a link without both its label and where it leads, a picture none of this
 * device's shows (`imagePartShown`), a card with no words and nothing in it
 * that draws, a list with no item that draws (`item`; a table needs both a
 * column and a row), a form that asks nothing, a ring none of whose numbers is more than zero, an
 * element its visitor closed, a button that opens nothing, and what opens at a
 * press without a button to press, draw nothing. A place whose only element is such a one is no
 * place, so a section that offers a slot is the page it was until an element
 * is given something to show. On the editor's preview one that holds others is
 * drawn all the same (`stands`), so what is not filled in yet is seen in its
 * place, each part a note to pick, as is one that opens at a press; not one drawn from numbers, which has no
 * shape without them, nor one as small as what it holds.
 */
export function useElementDraws() {
  const onCanvas = useBuilderSurface() === 'canvas'
  const button = useButtonElement()
  const image = useImageElement()
  const { isMobileOrTablet } = useDevice()
  const { isClosed } = useClosedElements()

  /** Whether an element or an item of its list has all it cannot be drawn without, and something to show. */
  const lacks = ({ requires }: Pick<UiListBinding, 'requires'>, part: UiPart): boolean => !!requires?.some(name => !hasContent(part[name]))
  const holds = ({ needs, requires }: Pick<UiListBinding, 'needs' | 'requires'>, part: UiPart): boolean =>
    !lacks({ requires }, part)
    && (needs === 'always' || needs.some(name => hasContent(part[name])) || (part.elements ?? []).some(draws))

  const draws = ({ type, part }: ElementItem): boolean => {
    if (isClosed(part)) return false
    switch (type) {
      case 'button': return !!button(part, ELEMENT_GROUP_LOOKS.button)
      case 'image': return !!imagePartShown(image(part), isMobileOrTablet.value)
      case 'text': return hasVisibleContent(part.content as string | undefined)
      case 'form': return (part.elements ?? []).some(storeFormAsks)
      default: {
        const binding = UI_BINDINGS[type]
        if (!binding) return false
        if (type === 'chart' && part.type === 'donut' && !(part.data as UiPart[] | undefined)?.some(point => hasContent(point.label) && ringShare(part, point))) return false
        // Something that opens at a press is on the page by its button; a window can be called by its title alone.
        const trigger = part.trigger as ButtonElementProps | undefined
        if (binding.opens === 'window' && !trigger) return false
        if (binding.opens === 'place' && !hasContent(trigger?.label)) return false
        return shows(binding, part)
      }
    }
  }
  /** Whether it has something to show: of its own, in a list, or in one of its places. */
  const shows = (binding: UiBinding, part: UiPart): boolean => !lacks(binding, part) && (
    holds(binding, part)
    || (!!binding.lists && binding.lists.every(list => (part[list.prop] as UiPart[] | undefined ?? []).some(item => holds(list, item))))
    || Object.keys(binding.slots ?? {}).some(slot => ((part[slot] as UiPart | undefined)?.elements ?? []).some(draws))
  )
  /** Whether a window has something to show, whatever opens it. */
  const opens = ({ type, part }: ElementItem): boolean => shows(UI_BINDINGS[type]!, part)
  const stands = (item: ElementItem): boolean => {
    if (draws(item)) return true
    if (item.type === 'form') return onCanvas && (item.part.elements ?? []).some(({ type }) => isStoreFormField(type))
    const binding = UI_BINDINGS[item.type]
    if (onCanvas && binding?.opens) return true
    if (!onCanvas || !binding?.wide || FROM_NUMBERS.has(item.type)) return false
    const { part } = item
    return [part.elements, ...(binding.lists ?? []).map(({ prop }) => part[prop]), ...Object.keys(binding.slots ?? {}).map(slot => (part[slot] as UiPart | undefined)?.elements)]
      .some(held => Array.isArray(held) && held.length > 0)
  }
  return Object.assign(draws, { item: holds, stands, opens })
}
