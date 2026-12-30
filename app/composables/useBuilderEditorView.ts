import { DEFAULT_LOCALE } from '~~/i18n/locales'
import type { SupportedLocale } from '~~/i18n/locales'

/**
 * What the page editor shows, kept in the address (`BUILDER_EDITOR_QUERY`)
 * so a reload, a shared link or Back restores it: the document being
 * edited, the selected section or block (or the panel shown in its place:
 * the theme), the language it is edited in, and the width the preview is
 * drawn at.
 *
 * Opening another document is a step in the history (Back returns to the
 * previous page); selecting a node replaces the current entry, so Back does
 * not walk through every click. A value that is not a document key or a node
 * reference is read as absent: the address is typed by people.
 */
export function useBuilderEditorView() {
  const route = useRoute()
  const router = useRouter()
  const tenantStore = useTenantStore()

  const queryValue = (name: string): string | undefined => {
    const value = route.query[name]
    return typeof value === 'string' ? value : undefined
  }

  const documentKey = computed(() => {
    const key = queryValue(BUILDER_EDITOR_QUERY.document)
    return key !== undefined && BUILDER_DOCUMENT_KEY_PATTERN.test(key) ? key : BUILDER_EDITOR_HOME_DOCUMENT
  })

  /** The selected node's reference (`builderNodeRef`), when one is selected. */
  const selected = computed(() => {
    const ref = queryValue(BUILDER_EDITOR_QUERY.node)
    return ref !== undefined && parseBuilderNodeRef(ref) ? ref : undefined
  })

  /**
   * The language being edited: the draft's (`DEFAULT_LOCALE`, in which every
   * document is written) unless the address names another language the store
   * serves, which is then written as a translation (`builderTranslation.ts`).
   */
  const locale = computed<SupportedLocale>(() => {
    const value = queryValue(BUILDER_EDITOR_QUERY.locale)
    return tenantStore.availableLocales.find(served => served === value && served !== DEFAULT_LOCALE) ?? DEFAULT_LOCALE
  })

  /** The panel the settings pane shows instead of a node's settings (the theme), when one is open. */
  const panel = computed<BuilderEditorPanel | undefined>(() => {
    const value = queryValue(BUILDER_EDITOR_QUERY.panel)
    return BUILDER_EDITOR_PANELS.find(name => name === value)
  })

  /** The width the preview is drawn at (`BUILDER_PREVIEW_DEVICES`); `full` fills the pane. */
  const device = computed<BuilderPreviewDevice>(() => {
    const value = queryValue(BUILDER_EDITOR_QUERY.device)
    return value !== undefined && Object.hasOwn(BUILDER_PREVIEW_DEVICES, value) ? value as BuilderPreviewDevice : 'full'
  })

  /** Opens `key`; `replace` when the document left behind is gone (a deleted page), so Back does not return to it. */
  async function openDocument(key: string, { replace = false }: { replace?: boolean } = {}): Promise<void> {
    const { [BUILDER_EDITOR_QUERY.node]: _, ...query } = route.query
    const location = { query: { ...query, [BUILDER_EDITOR_QUERY.document]: key } }
    await (replace ? router.replace(location) : router.push(location))
  }

  /** Goes up when the node that is selected is picked once more: the address says nothing new, but the preview may have closed what holds it. */
  const pickedAgain = useState('builder-picked-again', () => 0)

  async function select(ref: string | undefined): Promise<void> {
    if (ref !== undefined && ref === selected.value) pickedAgain.value++
    const { [BUILDER_EDITOR_QUERY.node]: _, [BUILDER_EDITOR_QUERY.panel]: __, ...query } = route.query
    await router.replace({ query: ref === undefined ? query : { ...query, [BUILDER_EDITOR_QUERY.node]: ref } })
  }

  /** The setting to open in the panel, asked for on the canvas: its node and its path (`prompt.title`). The form that shows it takes it. */
  const settingAsked = useState<{ ref: string, path: string } | undefined>('builder-setting-asked', () => undefined)

  /** Selects a node and opens one of its settings in the panel, with the keyboard in it. */
  async function askSetting(ref: string, path: string): Promise<void> {
    settingAsked.value = { ref, path }
    await select(ref)
  }

  /** Opens a panel in the settings pane in place of the selection, or closes it; like a selection, it replaces the current entry. */
  async function openPanel(next: BuilderEditorPanel | undefined): Promise<void> {
    const { [BUILDER_EDITOR_QUERY.node]: _, [BUILDER_EDITOR_QUERY.panel]: __, ...query } = route.query
    await router.replace({ query: next === undefined ? query : { ...query, [BUILDER_EDITOR_QUERY.panel]: next } })
  }

  /** Draws the preview at another width; like a selection, it replaces the current entry. */
  async function setDevice(next: BuilderPreviewDevice): Promise<void> {
    const { [BUILDER_EDITOR_QUERY.device]: _, ...query } = route.query
    await router.replace({ query: next === 'full' ? query : { ...query, [BUILDER_EDITOR_QUERY.device]: next } })
  }

  /** Edits another language; like a selection, it replaces the current entry. */
  async function setLocale(next: SupportedLocale): Promise<void> {
    const { [BUILDER_EDITOR_QUERY.locale]: _, ...query } = route.query
    await router.replace({ query: next === DEFAULT_LOCALE ? query : { ...query, [BUILDER_EDITOR_QUERY.locale]: next } })
  }

  return { documentKey, selected, pickedAgain, settingAsked, panel, locale, device, openDocument, select, askSetting, openPanel, setLocale, setDevice }
}
