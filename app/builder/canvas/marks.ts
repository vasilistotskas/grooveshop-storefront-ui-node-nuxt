/** What the marks of the canvas say of a place on the page (`useBuilderMark` puts them there, `bridge.ts` acts on them). */

/** A text of the page that may be typed over: the element that draws it, and the setting of a node it is. */
export interface CanvasText {
  mark: HTMLElement
  node: string
  pointer: SettingsPointer
}

/** The elements that take no words in them, whatever is marked. */
const HOLDS_NO_TEXT = 'img, input, textarea, select, svg, picture, video, audio, iframe, canvas, object, embed, hr, br'

/**
 * The node a target is on: the innermost node mark around it, the node that a
 * text drawn outside its node's mark names, or the item of a Nuxt UI list the
 * target is in (`BUILDER_CANVAS_ITEMS_ATTRIBUTE`).
 */
export function nodeAt(target: EventTarget | null): string | null {
  for (let element = target instanceof Element ? target : null; element; element = element.parentElement) {
    const own = element.getAttribute(BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE) ?? element.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)
    if (own) return own
    const list = element.parentElement
    const ids = list?.getAttribute(BUILDER_CANVAS_ITEMS_ATTRIBUTE)?.split(' ')
    const item = list && ids?.[Array.prototype.indexOf.call(list.children, element)]
    if (item) return item
  }
  return null
}

/** The text a target is part of, and the node it is a setting of. */
export function textAt(target: EventTarget | null): CanvasText | null {
  const mark = target instanceof Element ? target.closest<HTMLElement>(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`) : null
  const node = nodeAt(mark)
  return mark && node && !mark.matches(HOLDS_NO_TEXT) ? { mark, node, pointer: mark.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) as SettingsPointer } : null
}
