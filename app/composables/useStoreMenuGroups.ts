/** The links a `store_menu` element draws, in their groups: the header's are one without a name, the footer's a column each. A group with no link left is none. */
export function useStoreMenuGroups(): (part: UiPart) => NavColumn[] {
  const { headerItems, footerColumns } = useNavigation()
  return part => (part.menu === 'footer' ? footerColumns.value ?? [] : [{ label: '', children: headerItems.value ?? [] }])
    .filter(({ children }) => children.length > 0)
}
