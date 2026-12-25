/**
 * Where the section at `position` of a page stands: under the page's own
 * content once the page's anchor (a product, a form) is above it, so a hero
 * there does not fetch its picture ahead of the product's.
 */
export function sectionPlacement(sections: readonly BuilderSection[], position: number): PageSectionPlacement {
  return sections.slice(0, position).some(({ componentType }) => isPageAnchor(componentType)) ? 'below-content' : 'top'
}
