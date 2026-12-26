/**
 * The elements that open over the page (`opens: 'window'` in
 * `shared/builder/nuxt-ui/elements.json`), which a button anywhere on the page
 * can open. In a file of its own: a page with a button reads it, and needs
 * none of the rest of the builder's constants.
 */
export const BUILDER_WINDOW_TYPES = ['modal', 'slideover'] as const
