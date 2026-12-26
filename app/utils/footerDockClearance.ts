/**
 * The room the end of a designed store's page leaves for what stands along the
 * bottom of the screen: the floating tab bar on a phone, and a page's sticky
 * buy bar (`data-action-bar`: the product page) above it, or at the foot of a
 * desktop's. The design's footer takes it, or the store's sections under it.
 */
export function footerDockClearance(tabBar: boolean): string[] {
  return [
    tabBar
      ? `
        max-lg:pb-[calc(6.5rem+env(safe-area-inset-bottom))]
        max-lg:[body:has([data-action-bar])_&]:pb-[calc(11.25rem+env(safe-area-inset-bottom))]
      `
      : `
        max-lg:[body:has([data-action-bar])_&]:pb-[calc(6.5rem+env(safe-area-inset-bottom))]
      `,
    'lg:[body:has([data-action-bar])_&]:pb-22',
  ]
}
