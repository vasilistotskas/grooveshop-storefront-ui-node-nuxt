import type { ElementStyle } from '~~/shared/builder/nuxt-ui/style'

/** How wide what opens is, by the step of its style, where the screen has the room: as a window over the page, and as a box beside its button. */
const WINDOW_WIDTH: Readonly<Record<string, string>> = { sm: 'sm:max-w-sm', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', full: 'sm:max-w-[calc(100vw-2rem)]' }
const BOX_WIDTH: Readonly<Record<string, string>> = {
  sm: 'max-w-[min(var(--container-3xs),calc(100vw-1rem))]',
  md: 'max-w-[min(var(--container-md),calc(100vw-1rem))]',
  lg: 'max-w-[min(var(--container-2xl),calc(100vw-1rem))]',
  full: 'max-w-[calc(100vw-1rem)]',
}

/** The merchant's style by part, and their width of what opens apart: a step of the page's own width means nothing over it. */
function openedStyle(style: ElementStyle | undefined, widths: Readonly<Record<string, string>>) {
  const { width, ...content } = style?.content ?? {}
  return { chosen: styleClasses(style && { ...style, content }), width: width && widths[width] }
}

/** What fits a window (`modal`, `slideover`) to a page of a store, over what the merchant set of it: a long title breaks and keeps off the closing button. */
export function windowProps(props: Record<string, unknown>, style: ElementStyle | undefined): Record<string, unknown> {
  const { chosen, width } = openedStyle(style, WINDOW_WIDTH)
  return { ...props, ui: {
    ...chosen,
    content: ['wrap-anywhere', props.fullscreen !== true && width, ['top', 'bottom'].includes(props.side as string) && 'mx-auto', chosen?.content],
    wrapper: 'min-w-0 pe-12',
    // What is in it scrolls by itself (`Element/Scroll`), which has its padding.
    body: 'flex min-h-0 flex-col overflow-hidden p-0 sm:p-0',
    description: ['whitespace-pre-line', chosen?.description],
  } }
}

/** What fits something that opens where its button stands to a page of a store. */
export const PLACED: Readonly<Record<string, (style: ElementStyle | undefined) => Record<string, unknown>>> = {
  popover: (style) => {
    const { chosen, width } = openedStyle(style, BOX_WIDTH)
    return { content: ['w-max p-4 wrap-anywhere', width ?? 'max-w-[min(var(--container-xs),calc(100vw-1rem))]', chosen?.content] }
  },
  // Not modal: it takes nothing from the page behind it. Its words take more lines before they are cut.
  dropdown_menu: (style) => {
    const { chosen, width } = openedStyle(style, BOX_WIDTH)
    return {
      ...chosen,
      content: [width ?? 'max-w-[min(var(--container-xs),calc(100vw-1rem))]', chosen?.content],
      itemLabel: ['whitespace-normal wrap-anywhere', chosen?.itemLabel],
      itemDescription: ['whitespace-normal wrap-anywhere text-toned', chosen?.itemDescription],
    }
  },
  collapsible: (style) => {
    const chosen = styleClasses(style)
    // Closed it keeps a box, for the browser's search to find, which takes no room here.
    return { root: ['w-full', chosen?.root], content: ['[&[hidden]]:absolute', chosen?.content] }
  },
}
