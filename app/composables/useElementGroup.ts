/** The elements of an open slot (`PageSection/ElementGroup`) that draw something (`useElementDraws`), in the order the merchant gave them. */
export function useElementGroup(): (group: ElementGroupProps | undefined) => ElementItem[] {
  const draws = useElementDraws()
  return group => (group?.elements ?? []).filter(draws)
}
