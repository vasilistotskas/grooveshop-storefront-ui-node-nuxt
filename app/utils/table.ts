/**
 * A table column's header that assistive tech reads and the page does not
 * draw, for a column that needs no visible title (a row's menu). Never an
 * empty string: a header cell with no text names nothing, and the server
 * renders no text node for one while the client expects it, which is a
 * hydration mismatch.
 */
export const screenReaderHeader = (label: string) => () => h('span', { class: 'sr-only' }, label)
