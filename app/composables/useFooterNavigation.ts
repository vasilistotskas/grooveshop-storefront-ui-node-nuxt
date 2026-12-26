/**
 * The default footer's links, in the two weights the Groove Volt footer
 * gives them:
 *
 * - `primary` — the columns a shopper scans: Shop and Help. Visible on
 *   every width.
 * - `secondary` — company and legal links: one inline row in the
 *   desktop footer's bottom bar, one collapsed row on a phone.
 *
 * An operator-configured footer (the store's builder `group:footer` menu)
 * replaces the standard columns (`useStandardFooter`): its first two columns
 * are the primary ones and every later column's links are secondary —
 * the demo store's Shop, Help, Company and Legal columns land exactly
 * as the design draws them.
 *
 * A column's weight is its place in the menu: one that is not drawn, because
 * a feature took all its links away, does not move the next up.
 *
 * Published content pages the columns do not already link are added to
 * the secondary links, so no published document is left unreachable, and the
 * legal texts with them (`unlinkedFooterPages`).
 *
 * The webside footer reads `useFooterLinks`; this is the default
 * tree's own.
 */
/** How many columns of the menu are the footer's own columns; the later ones are its small links. */
const PRIMARY_COLUMNS = 2

export function useFooterNavigation() {
  const { footerColumns } = useNavigation()
  const { links: contentPageLinks } = useFooterContentPages()
  const standard = useStandardFooter()
  const legal = useLegalLinks()

  const columns = computed(() => footerColumns.value?.map((column, index) => ({
    place: column.place ?? index,
    nodeId: column.nodeId,
    label: column.label,
    showsMerchantIdentity: column.showsMerchantIdentity,
    children: column.children.map(footerLinkOf),
  })) ?? standard.value.map((column, place) => ({ ...column, place })).filter(({ children }) => children.length > 0))

  const primary = computed<FooterLinkColumn[]>(() =>
    columns.value.filter(({ place }) => place < PRIMARY_COLUMNS).map(({ place: _, ...column }) => column))

  const secondary = computed<FooterLink[]>(() => [
    ...columns.value.filter(({ place }) => place >= PRIMARY_COLUMNS).flatMap(({ children }) => children),
    ...unlinkedFooterPages(columns.value, contentPageLinks.value, legal.value),
  ])

  return { primary, secondary }
}
