/** A search field on the page, in the order the fields registered. */
interface SearchField {
  id: string
  /** The header's field: it owns the shortcut whenever it is on the page. */
  header: boolean
}

/**
 * The search shortcuts (Ctrl+K / Cmd+K and "/") for ONE search field of the
 * page at a time. Every field registers here; the owner is the header's field
 * when there is one, else the first other field, and only the owner answers
 * the keys and advertises them, on a Greek keyboard too (`withGreekKeys`). Before, every field registered its own, so a
 * page with the header's field and a section's (the search band, a hero)
 * opened one palette per field, stacked; with a single owner it opens one,
 * and a page whose header has no search field (a design of a store's own)
 * still has the shortcut, on its section field.
 *
 * The fields register while they set up, on the server too. A section's field
 * can be drawn there before the header's has registered, so it owns nothing
 * until it is mounted: it would show a hint the browser takes away again. A
 * field that goes away takes itself out and the ownership moves to the next one. A header
 * field that hydrates late (`hydrate-on-idle`) owns the shortcut from the
 * server render on and answers it once it has hydrated.
 *
 * On the page builder's canvas (`useBuilderSurface`) there is no owner: the
 * preview is a picture of the store, not a store to search, and Ctrl+K / Cmd+K
 * there belongs to the editor's assistant (the canvas forwards it).
 *
 * @param header whether the field is the header's
 * @param open what the shortcut does: open this field's palette
 */
export function useSearchShortcut(header: boolean, open: () => void) {
  const fields = useState<SearchField[]>('search-shortcut-fields', () => [])
  const id = useId()
  const onCanvas = useBuilderSurface() === 'canvas'

  if (!fields.value.some(field => field.id === id)) {
    fields.value = [...fields.value, { id, header }]
  }
  onBeforeUnmount(() => {
    fields.value = fields.value.filter(field => field.id !== id)
  })

  const mounted = useMounted()
  const owner = computed(() => !onCanvas && (header || mounted.value) && (fields.value.find(field => field.header) ?? fields.value[0])?.id === id)

  defineShortcuts(computed(() => owner.value
    ? withGreekKeys({
        'meta_k': { handler: open },
        '/': { usingInput: false, handler: open },
      })
    : {}))

  return { owner }
}
