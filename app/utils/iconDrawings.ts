import type { NuxtApp } from '#app'

/**
 * Hands @nuxt/icon the drawings a page or a menu brought along
 * (`resolveIcons`), before what draws them is made: `NuxtIconCss` looks an
 * icon up in the payload under its name before it asks the server for it. So
 * an icon the app does not hold is there with the page a shopper goes to,
 * and in a part the page drew closed (a tab), as it is in the server's HTML.
 */
export function keepIconDrawings(nuxtApp: NuxtApp, ...drawings: readonly (IconDrawings | undefined)[]): void {
  Object.assign(nuxtApp.payload.data, ...drawings)
}

/** The drawings a preview brought along: its pages' and its menus'. */
export const previewIconDrawings = ({ pages, navigation }: BuilderPreviewResponse): (IconDrawings | undefined)[] =>
  [...Object.values(pages).map(page => page.icons), navigation.icons]
