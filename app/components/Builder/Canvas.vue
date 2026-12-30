<script lang="ts" setup>
import { localizedPath } from '~~/shared/i18n/localeFromPath'

const props = defineProps<{
  /** The page document the preview draws. */
  documentKey: string
  /**
   * What is looked at in place of a document: a stored version of the page, of
   * one of its section groups or of the theme the page is drawn with; or a page
   * nobody has made yet, which stands in for another and is called `name`.
   * The canvas is then a picture only, nothing in it selects, adds or moves
   * anything.
   */
  preview?: { key: string, copy: BuilderWorkingCopy, name?: string }
}>()

const emit = defineEmits<{
  /** Undo or redo was pressed inside the page shown. */
  step: [direction: 'undo' | 'redo']
}>()

const { t } = useStoreI18n('components/Builder/Canvas')
const { documentLabel, nodeLabel, problemText } = useBuilderLabels()
const store = useBuilderEditorStore()
const autosave = useBuilderAutosaveStore()
const assistant = useBuilderAssistantStore()
const { device, selected, pickedAgain, locale, openDocument, select, setDevice } = useBuilderEditorView()
const localePath = useLocalePath()
const toast = useToast()

const frame = useTemplateRef<HTMLIFrameElement>('frame')
const pane = useTemplateRef<HTMLElement>('pane')
const { width: paneWidth, height: paneHeight } = useElementSize(pane)

/** Where the canvas stands: drawing the copies it was sent, showing them, or showing the last it could. */
const state = ref<'loading' | 'drawn' | 'failed'>('loading')
/** Whether what it shows is without the data of some section: an empty place there is a read that failed, not the store's own choice. */
const readFailed = ref(false)

/**
 * A template the page of every record draws (every blog post) has no page of
 * its own: it is drawn on the store's newest record (`useBuilderPreviewRecord`),
 * where a visitor sees it, or on the one a link of the preview led to.
 */
const recordKind = computed(() => builderDocumentRecord(props.documentKey))
/** The search page has results to show only for a search: it searches for a word of the newest product. */
const searches = computed(() => builderDocumentAnswersSearch(props.documentKey))
const { record: newestRecord, status: recordStatus, refresh: refreshRecord } = useBuilderPreviewRecord(() => searches.value ? 'product' : recordKind.value, locale)
/** That product is still being found: the page waits, to be loaded once. */
const findingWord = computed(() => searches.value && (recordStatus.value === 'pending' || recordStatus.value === 'idle'))
const followedRecord = ref<string>()
watch(recordKind, () => {
  followedRecord.value = undefined
})

/**
 * A private page (the cart, the checkout, the account, the sign-in) is drawn
 * on sample data, by a frame that holds nobody's session (`PRIVATE_PAGES`): the
 * editor asks for the preview itself and sends the answer.
 */
const isPrivate = computed(() => builderDocumentPrivate(props.documentKey))
/** The states that page can be looked at in (a cart with products, an empty one), and the one it is in: the first, on every page opened. */
const pageStates = computed(() => isPrivate.value ? privatePageStates(parseBuilderDocumentKey(props.documentKey).name ?? '') : [])
const pageState = ref<PrivatePageState>('full')
/** The template draws other pages too, and only this one is shown. */
const oneOfMany = computed(() => {
  const { name = '' } = parseBuilderDocumentKey(props.documentKey)
  return isPrivate.value && privatePageIsOneOfMany(name) ? name : undefined
})
const pageStateItems = computed(() => pageStates.value.map(value => ({ value, label: t(`states.${value}`) })))
watch(() => props.documentKey, () => {
  pageState.value = 'full'
})

/**
 * The store page that draws the document, asked for as the preview
 * (`BUILDER_CANVAS_QUERY`), in the language being edited: the page then
 * asks for the preview in it (`X-Language`), and draws its own texts in it.
 */
const src = computed(() => {
  const path = recordKind.value
    ? followedRecord.value ?? newestRecord.value?.path
    : builderDocumentPath(props.documentKey) ?? builderDocumentOutlet(props.documentKey)
  if (!path || findingWord.value) return undefined
  // As it is written: `localePath` knows the page by its name, and would open a
  // private page at its own address, with the person's own data.
  if (isPrivate.value) {
    const asked = pageState.value === 'full' ? '' : `${new URLSearchParams({ [BUILDER_PRIVATE_STATE_QUERY]: pageState.value })}&`
    return `${localizedPath(locale.value, path)}?${asked}${BUILDER_CANVAS_QUERY}`
  }
  const search = searches.value && newestRecord.value?.name ? `${new URLSearchParams({ query: builderPreviewWord(newestRecord.value.name) })}&` : ''
  return `${localePath(pathLocation(path), locale.value)}?${search}${BUILDER_CANVAS_QUERY}`
})

/**
 * Why there is no preview: the template's record is still being found, could
 * not be read (`failed`), or the store has none to draw it on (`empty`); or
 * the document draws on no page.
 */
const missing = computed<'finding' | 'failed' | 'empty' | 'none'>(() => {
  if (findingWord.value) return 'finding'
  if (!recordKind.value) return 'none'
  if (recordStatus.value === 'error') return 'failed'
  return recordStatus.value === 'success' ? 'empty' : 'finding'
})
/** Where the texts of that state are: the record's own words, one set per kind. */
const missingTexts = computed(() => recordKind.value ? `records.${recordKind.value}.${missing.value}` : 'none')
watch(src, () => {
  state.value = 'loading'
  forgetFrame()
})

/**
 * What the assistant's result would make of the document it was asked about,
 * while the person looks at it (`useBuilderAssistantStore().preview`): drawn
 * in place of the editor's copy, which is untouched. Never over a stored
 * version looked at.
 */
const proposed = computed(() => props.preview ? undefined : assistant.preview)

/** The copies the preview draws: this page, and the section groups around it. */
const documents = computed<BuilderCanvasDocuments>(() => Object.fromEntries(
  [props.documentKey, ...store.groups.map(({ key }) => key)].flatMap((key) => {
    const copy = props.preview?.key === key ? props.preview.copy : proposed.value?.documentKey === key ? proposed.value.copy : store.opened[key]?.copy
    return copy ? [[key, copy]] : []
  }),
))

/** The selected node, when this canvas draws the document it is in: the page's own, and the section groups around it. */
const selectedNode = computed(() => {
  const ref = selected.value && !props.preview ? parseBuilderNodeRef(selected.value) : undefined
  return ref && ref.documentKey in documents.value ? ref.nodeId : null
})

/** Where the section under the pointer and the selected one are drawn in the canvas (its CSS pixels). */
const boxes = ref<{ hover: BuilderCanvasBox | null, selected: BuilderCanvasBox | null, changed: BuilderCanvasBox[], closes: BuilderCanvasBox[], pressed: BuilderCanvasBox | null }>({ hover: null, selected: null, changed: [], closes: [], pressed: null })

/** The node a click on the canvas picked, until the canvas is told that it is selected. */
let picked: string | undefined
function tellSelection(): void {
  const node = selectedNode.value
  const answersPress = node !== null && node === picked
  if (answersPress) picked = undefined
  const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'select', node, answersPress }
  frame.value?.contentWindow?.postMessage(command, window.location.origin)
}
watch([selectedNode, pickedAgain], tellSelection)

/** A text of the page typed over where it stands: what is stored for it goes to the canvas, and what is typed comes back. */
const { editing, full, begin, write, end, forgetFrame, openSetting } = useBuilderTextEditing(documents, {
  tell: (text) => {
    const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'text', text }
    frame.value?.contentWindow?.postMessage(command, window.location.origin)
  },
  named: name => t('editing.name', { name }),
  refused: max => toast.add({ id: 'builder:canvas-text', title: t('editing.refused'), description: t('editing.full', { max }), icon: 'i-lucide-triangle-alert', color: 'warning' }),
})
/** Whether a text of the page may be typed over: never by who may only look, nor in a version or a proposal looked at. */
const writable = computed(() => store.canEdit && !props.preview && !proposed.value)
/** What is said while a text is typed over: how it ends, and that nothing more fits. */
const editingNote = computed(() => {
  const now = editing.value
  if (!now) return ''
  if (full.value) return t('editing.full', { max: now.field.maxLength })
  return t(now.field.kind === 'textarea' ? 'editing.lines' : 'editing.line')
})
// Said too, and cleared after, or the same words would not be said the next time.
const announcer = useAnnouncer()
watch(editingNote, note => note ? announcer.polite(note) : announcer.set(''))

/** The sections of this page the assistant's result changes: the canvas says where they are, to be outlined. */
const changedNodes = computed(() => proposed.value?.documentKey === props.documentKey ? proposed.value.sections : [])
function tellChanged(): void {
  const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'changed', nodes: changedNodes.value }
  frame.value?.contentWindow?.postMessage(command, window.location.origin)
}
watch(changedNodes, tellChanged)

/** What that frame asked for and its samples do not answer: a part of the page may be missing, and this names it. */
const refusedRequests = ref<string[]>([])
watch(src, () => {
  refusedRequests.value = []
})

let latestPreview = 0
async function sendPreview(): Promise<void> {
  const request = ++latestPreview
  try {
    const preview = await $api<BuilderPreviewResponse>('/api/builder/preview', {
      method: 'POST',
      // The language being edited, not the editor's own.
      headers: { 'X-Language': locale.value },
      body: { documents: documents.value },
    })
    if (request !== latestPreview) return
    const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'preview', preview }
    frame.value?.contentWindow?.postMessage(command, window.location.origin)
  }
  catch {
    // The route logs its own failure; the canvas keeps what it last drew.
    if (request === latestPreview) state.value = 'failed'
  }
}
const sendPreviewSoon = useDebounceFn(sendPreview, BUILDER_CANVAS_PREVIEW_DELAY_MS)

function send(): void {
  const target = frame.value?.contentWindow
  if (!target) return
  if (isPrivate.value) {
    void sendPreviewSoon()
    return
  }
  // A plain copy: the store's reactive copies cannot cross windows.
  const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'documents', documents: JSON.parse(JSON.stringify(documents.value)) }
  target.postMessage(command, window.location.origin)
}
watch(documents, send, { deep: true })

/** Asks for what is looked at again, drawn or not. */
function retryPreview(): void {
  state.value = 'loading'
  send()
}

/** The theme being edited (or the version of it looked at), when the store has one: the canvas draws the page with it. */
const theme = computed(() => {
  const copy = props.preview?.key === BUILDER_THEME_DOCUMENT ? props.preview.copy : store.theme?.copy
  const parsed = zThemeSettings.safeParse(copy?.draft.settings)
  return parsed.success ? parsed.data : undefined
})

/**
 * As it is sent, and compared: a save or a publish gives the theme a new object
 * with the same settings, which is no other theme, and one sent anew ends a
 * text being typed over.
 */
const themeText = computed(() => theme.value && JSON.stringify(theme.value))

function sendTheme(): void {
  const target = frame.value?.contentWindow
  if (!target || !themeText.value) return
  const command: BuilderCanvasCommand = { channel: BUILDER_CANVAS_CHANNEL, type: 'theme', settings: JSON.parse(themeText.value) }
  target.postMessage(command, window.location.origin)
}
watch(themeText, sendTheme)

/** A text was typed over, or was to be: the canvas is told what there is now, for the page itself to draw it. */
function endEditing(node: string, pointer: SettingsPointer, how: 'end' | 'cancel'): void {
  end(node, pointer, how)
  // An answer on its way has the text of a pause.
  latestPreview++
  send()
}

useEventListener(window, 'message', (event: MessageEvent) => {
  if (!frame.value || event.source !== frame.value.contentWindow || event.origin !== window.location.origin) return
  const message = ZodBuilderCanvasEvent.safeParse(event.data)
  if (!message.success) return
  switch (message.data.type) {
    case 'ready':
      forgetFrame()
      send()
      sendTheme()
      tellSelection()
      tellChanged()
      break
    case 'pick':
      if (!props.preview) pick(message.data.node)
      break
    case 'boxes':
      // The pointer left the frame for an insert point over it: the section it
      // was on stays the hovered one until the pointer leaves the insert point.
      boxes.value = {
        hover: message.data.hover ?? (onInsertPoint.value ? boxes.value.hover : null),
        selected: message.data.selected,
        changed: message.data.changed,
        closes: message.data.closes,
        pressed: message.data.pressed,
      }
      break
    case 'editing': {
      const { node, pointer, state } = message.data
      if (state === 'end' || state === 'cancel') endEditing(node, pointer, state)
      else if (state === 'full' || state === 'room') full.value = state === 'full'
      else if (writable.value) (state === 'begin' ? begin : openSetting)(node, pointer)
      break
    }
    case 'edit':
      write(message.data.node, message.data.pointer, message.data.value)
      break
    case 'history':
      if (!props.preview) emit('step', message.data.step)
      break
    case 'assistant':
      if (!props.preview && store.canEdit) assistant.show()
      break
    case 'drawn':
      state.value = 'drawn'
      readFailed.value = message.data.readFailed
      break
    case 'failed':
      state.value = 'failed'
      break
    case 'refused':
      if (!refusedRequests.value.includes(message.data.request)) refusedRequests.value.push(message.data.request)
      break
    case 'navigate':
      void follow(message.data.path)
      break
  }
})

/**
 * What a click in the preview picked: a node of the page, or of a section
 * group drawn around it (the header, the footer). The preview says the node
 * only, so the document is the one of those drawn that holds it.
 */
function pick(node: string): void {
  const key = builderDocumentOfNode(documents.value, node)
  if (!key) return
  picked = node
  void select(builderNodeRef(key, node))
}

/**
 * A link followed in the preview: to another record the open template draws
 * (from one post to the next), the template stays open and is shown on that
 * one; else it opens the page it leads to, when the store builds that page
 * here.
 */
async function follow(path: string): Promise<void> {
  if (props.preview) return
  const record = recordKind.value && builderRecordAt(path, recordKind.value)
  if (record) {
    followedRecord.value = record
    return
  }
  const key = builderDocumentAt(path, store.pages.map(({ key }) => key))
  if (key) {
    if (key !== props.documentKey) await openDocument(key)
    return
  }
  toast.add({ title: t('elsewhere.title'), description: t('elsewhere.description', { path }), icon: 'i-lucide-info', color: 'info' })
}

/**
 * Why the store refused the last save of a document drawn here, for what is
 * wrong with the document as a whole (its lists, its size): no section and
 * no page setting shows those, so the canvas says them, in the editor's own
 * words for a code it knows and in the store's otherwise. A section group's
 * reason is named by the group.
 */
const refusals = computed(() => Object.keys(documents.value).flatMap((key) => {
  const document = store.opened[key]
  if (autosave.stateOf(key) !== 'invalid' || !document) return []
  return (autosave.saves[key]?.problems ?? []).filter(problem => builderDocumentProblem(problem.path)).map((problem) => {
    const reason = problem.code === 'too_many_queries'
      ? t('refused.codes.too_many_queries', { count: builderListCount(Object.values(document.copy.draft.sections), builderEditorBlocks), max: DATA_LIMITS.maxQueriesPerDocument })
      : problemText(problem)
    return key === props.documentKey ? reason : `${documentLabel(key)}: ${reason}`
  })
}))

/** Whether the changes are on their way to the store: a preview that failed then says they are still saved. */
const saving = computed(() => (['saved', 'pending', 'saving'] as BuilderSaveState[]).includes(autosave.overall))

const DEVICE_ICONS = {
  phone: 'i-lucide-smartphone',
  tablet: 'i-lucide-tablet',
  desktop: 'i-lucide-monitor',
  full: 'i-lucide-maximize-2',
} as const satisfies Record<BuilderPreviewDevice, string>
const devices = Object.keys(BUILDER_PREVIEW_DEVICES) as BuilderPreviewDevice[]

/**
 * The frame is drawn at the device's width and scaled down to fit the pane
 * when the pane is narrower, so a desktop page keeps its desktop layout.
 */
const frameWidth = computed(() => BUILDER_PREVIEW_DEVICES[device.value] ?? paneWidth.value)
const scale = computed(() => frameWidth.value > 0 && paneWidth.value > 0 ? Math.min(1, paneWidth.value / frameWidth.value) : 1)
const frameStyle = computed(() => ({
  width: `${frameWidth.value}px`,
  height: `${paneHeight.value / scale.value}px`,
  transform: scale.value < 1 ? `scale(${scale.value})` : undefined,
}))

/**
 * A box of the canvas in the pane's pixels: through the frame's offset in the
 * pane and its scale. Read when the boxes change, which the canvas reports on
 * every scroll and resize.
 */
function inPane(box: BuilderCanvasBox | null) {
  const frameElement = frame.value
  const paneElement = pane.value
  if (!box || !frameElement || !paneElement) return undefined
  const origin = frameElement.getBoundingClientRect()
  const within = paneElement.getBoundingClientRect()
  return {
    left: origin.left - within.left + box.x * scale.value,
    top: origin.top - within.top + box.y * scale.value,
    width: box.width * scale.value,
    height: box.height * scale.value,
  }
}
const hoverOutline = computed(() => inPane(boxes.value.hover))
const selectedOutline = computed(() => inPane(boxes.value.selected))
const changedOutlines = computed(() => boxes.value.changed.flatMap((box) => {
  const outline = inPane(box)
  return outline ? [{ node: box.node, ...outline }] : []
}))
const pixels = (value: number) => `${value}px`

/** The toolbar sits beside what is selected (`builderToolbarTop`), never past the pane's edges, nor over the button that closes a window or the place just pressed: the second press of a double click is for the page. */
const toolbarStyle = computed(() => {
  const outline = selectedOutline.value
  if (!outline) return undefined
  const left = Math.min(Math.max(outline.left, BUILDER_CANVAS_TOOLBAR.gap), paneWidth.value - BUILDER_CANVAS_TOOLBAR.width - BUILDER_CANVAS_TOOLBAR.gap)
  const inItsWay = [...boxes.value.closes, boxes.value.pressed].flatMap((box) => {
    const place = inPane(box)
    return place && place.left < left + BUILDER_CANVAS_TOOLBAR.width && place.left + place.width > left ? [place] : []
  })
  return {
    top: pixels(builderToolbarTop(outline, paneHeight.value, inItsWay)),
    left: pixels(left),
    width: pixels(BUILDER_CANVAS_TOOLBAR.width),
  }
})

const library = useBuilderLibraryStore()

/** Whether the pointer is on an insert point: the hovered section keeps its outline and points while it is. */
const onInsertPoint = ref(false)
function leaveInsertPoint(): void {
  onInsertPoint.value = false
}

/**
 * Where the preview offers to add a section: below the section under the
 * pointer and below the selected one, and above the first section, so every
 * place between sections is one click away. Each is a point on the edge of
 * that section's outline, in the pane's pixels, and the index the new section
 * takes in the page.
 */
const insertPoints = computed(() => {
  const document = store.opened[props.documentKey]
  if (!store.canEdit || !document || props.preview || editing.value) return []
  const order = document.copy.draft.order
  const nameOf = (node: string) => {
    const section = document.copy.draft.sections[node]
    return section ? nodeLabel(section) : node
  }
  const points = new Map<string, { key: string, left: number, top: number, index: number, label: string }>()
  for (const box of [boxes.value.hover, boxes.value.selected]) {
    const outline = inPane(box)
    const index = box ? order.indexOf(box.node) : -1
    if (!box || !outline || index < 0) continue
    const left = outline.left + outline.width / 2
    points.set(`below:${box.node}`, { key: `below:${box.node}`, left, top: outline.top + outline.height, index: index + 1, label: t('insert.below', { name: nameOf(box.node) }) })
    if (index === 0) points.set(`above:${box.node}`, { key: `above:${box.node}`, left, top: outline.top, index: 0, label: t('insert.above', { name: nameOf(box.node) }) })
  }
  return [...points.values()]
})

function insertAt(index: number): void {
  onInsertPoint.value = false
  library.open(props.documentKey, { index })
}

const pageName = computed(() => props.preview?.name ?? documentLabel(props.documentKey))

/**
 * Until the preview has drawn what is looked at, its frame holds the published
 * page, which is something else: it is not shown, and a failure says so
 * instead of leaving that page under this one's name.
 */
const notDrawn = computed(() => props.preview !== undefined && state.value !== 'drawn')
</script>

<template>
  <section
    class="flex h-full min-h-0 flex-col"
    :aria-label="t('label')"
  >
    <div
      class="
        flex h-11 shrink-0 items-center justify-between gap-2 border-b
        border-default px-3
      "
    >
      <div class="flex min-w-0 items-center gap-2">
        <p class="min-w-0 truncate text-sm text-muted">
          {{ pageName }}
        </p>
        <UBadge
          v-if="isPrivate"
          :label="t('sample')"
          color="neutral"
          variant="subtle"
          class="shrink-0"
        />
        <USelect
          v-if="pageStateItems.length"
          v-model="pageState"
          :items="pageStateItems"
          :aria-label="t('states.label')"
          size="sm"
          class="shrink-0"
        />
      </div>
      <UFieldGroup
        role="group"
        :aria-label="t('devices.label')"
      >
        <UTooltip
          v-for="name in devices"
          :key="name"
          :text="t(`devices.${name}`)"
        >
          <UButton
            :icon="DEVICE_ICONS[name]"
            color="neutral"
            :variant="device === name ? 'soft' : 'ghost'"
            size="sm"
            :aria-label="t(`devices.${name}`)"
            :aria-pressed="device === name"
            @click="() => setDevice(name)"
          />
        </UTooltip>
      </UFieldGroup>
    </div>

    <p
      v-if="oneOfMany"
      class="shrink-0 border-b border-default px-3 py-2 text-sm text-toned"
    >
      {{ t(`oneOfMany.${oneOfMany}`) }}
    </p>

    <UAlert
      v-if="refusals.length"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :title="t('refused.title')"
      class="m-3 mb-0 shrink-0"
    >
      <template #description>
        <ul class="flex flex-col gap-1">
          <li
            v-for="(reason, index) in refusals"
            :key="index"
          >
            {{ reason }}
          </li>
        </ul>
      </template>
    </UAlert>

    <UAlert
      v-if="state === 'failed' && !preview"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('failed.title')"
      :description="saving ? t('failed.description') : t('failed.notSaved')"
      :actions="[{ label: t('failed.retry'), color: 'warning', variant: 'outline', onClick: send }]"
      class="m-3 shrink-0"
    />
    <UAlert
      v-else-if="state === 'drawn' && readFailed"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('readFailed.title')"
      :description="t('readFailed.description')"
      :actions="[{ label: t('failed.retry'), color: 'warning', variant: 'outline', onClick: send }]"
      class="m-3 shrink-0"
    />

    <UAlert
      v-if="refusedRequests.length"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('unanswered.title')"
      class="m-3 mb-0 shrink-0"
    >
      <template #description>
        <p>{{ t('unanswered.description') }}</p>
        <ul class="font-mono text-xs">
          <li
            v-for="request in refusedRequests"
            :key="request"
          >
            {{ request }}
          </li>
        </ul>
      </template>
    </UAlert>

    <div
      ref="pane"
      class="relative min-h-0 flex-1 overflow-hidden bg-muted"
    >
      <template v-if="src">
        <div class="flex h-full justify-center">
          <iframe
            ref="frame"
            :key="src"
            :src="src"
            :title="t('frame', { name: pageName })"
            sandbox="allow-same-origin allow-scripts"
            class="shrink-0 origin-top border-0 bg-default"
            :class="notDrawn && 'invisible'"
            :style="frameStyle"
          />
        </div>
        <div
          v-if="hoverOutline && !preview && !editing"
          class="
            pointer-events-none absolute rounded-sm border-2 border-dashed
            border-primary/60
          "
          :style="{ left: pixels(hoverOutline.left), top: pixels(hoverOutline.top), width: pixels(hoverOutline.width), height: pixels(hoverOutline.height) }"
          data-builder-outline="hover"
        />
        <div
          v-for="outline in changedOutlines"
          :key="outline.node"
          class="
            pointer-events-none absolute rounded-sm border-2 border-dashed
            border-warning
          "
          :style="{ left: pixels(outline.left), top: pixels(outline.top), width: pixels(outline.width), height: pixels(outline.height) }"
          data-builder-outline="assistant"
        />
        <UBadge
          v-if="proposed && documents[proposed.documentKey]"
          icon="i-lucide-eye"
          :label="t('assistantPreview')"
          color="warning"
          variant="solid"
          size="lg"
          class="absolute bottom-3 left-3 shadow-md"
        />
        <div
          v-if="selectedOutline && !editing"
          class="
            pointer-events-none absolute rounded-sm border-2 border-primary
          "
          :style="{ left: pixels(selectedOutline.left), top: pixels(selectedOutline.top), width: pixels(selectedOutline.width), height: pixels(selectedOutline.height) }"
          data-builder-outline="selected"
        />
        <UTooltip
          v-for="point in insertPoints"
          :key="point.key"
          :text="point.label"
        >
          <UButton
            icon="i-lucide-plus"
            color="primary"
            size="xs"
            class="absolute -translate-1/2 rounded-full shadow-md"
            :style="{ left: pixels(point.left), top: pixels(point.top) }"
            :aria-label="point.label"
            data-builder-insert
            @mouseenter="() => { onInsertPoint = true }"
            @mouseleave="leaveInsertPoint"
            @click="() => insertAt(point.index)"
          />
        </UTooltip>
        <div
          v-if="toolbarStyle && store.canEdit && !preview && !editing"
          class="absolute rounded-md bg-default p-2 shadow-lg ring ring-default"
          :style="toolbarStyle"
        >
          <BuilderNodeActions />
        </div>
        <p
          v-if="editingNote"
          class="
            pointer-events-none absolute inset-x-3 bottom-3 mx-auto w-fit
            max-w-full rounded-md bg-inverted px-3 py-2 text-sm text-inverted
            shadow-lg
          "
        >
          {{ editingNote }}
        </p>
        <UEmpty
          v-if="preview && state === 'failed'"
          icon="i-lucide-monitor-off"
          variant="naked"
          class="absolute inset-0"
          role="alert"
          :title="t('failed.preview.title')"
          :description="t('failed.preview.description')"
          :actions="[{ label: t('failed.retry'), color: 'neutral', variant: 'outline', onClick: retryPreview }]"
        />
        <div
          v-if="state === 'loading'"
          class="absolute inset-0 grid place-items-center bg-default/80"
          role="status"
        >
          <span class="flex items-center gap-2 text-sm text-muted">
            <UIcon
              name="i-lucide-loader-circle"
              class="size-5 animate-spin"
            />
            {{ t('loading') }}
          </span>
        </div>
      </template>
      <div
        v-else-if="missing === 'finding'"
        class="grid h-full place-items-center"
        role="status"
      >
        <span class="flex items-center gap-2 text-sm text-muted">
          <UIcon
            name="i-lucide-loader-circle"
            class="size-5 animate-spin"
          />
          {{ t('loading') }}
        </span>
      </div>
      <UEmpty
        v-else
        icon="i-lucide-monitor-off"
        variant="naked"
        class="h-full"
        :title="t(`${missingTexts}.title`)"
        :description="t(`${missingTexts}.description`)"
        :actions="missing === 'failed' ? [{ label: t('failed.retry'), color: 'neutral', variant: 'outline', onClick: refreshRecord }] : undefined"
      />
    </div>
  </section>
</template>

<i18n lang="yaml">
el:
  label: Προεπισκόπηση
  insert:
    below: "Προσθήκη ενότητας κάτω από: {name}"
    above: "Προσθήκη ενότητας πάνω από: {name}"
  frame: "Προεπισκόπηση: {name}"
  editing:
    name: "Επεξεργασία κειμένου: {name}"
    line: Γράψτε πάνω στη σελίδα. Enter για τέλος, Esc για να μείνει όπως ήταν.
    lines: Γράψτε πάνω στη σελίδα. Enter για νέα γραμμή, Tab ή κλικ έξω από το κείμενο για τέλος, Esc για να μείνει όπως ήταν.
    full: "Το κείμενο χωράει έως {max} χαρακτήρες."
    refused: Οι τελευταίες λέξεις δεν κρατήθηκαν
  loading: Η προεπισκόπηση σχεδιάζεται…
  assistantPreview: Προεπισκόπηση από τον βοηθό
  devices:
    label: Πλάτος προεπισκόπησης
    phone: Κινητό
    tablet: Tablet
    desktop: Υπολογιστής
    full: Όλο το πλάτος
  failed:
    title: Η προεπισκόπηση δεν ενημερώθηκε
    description: Δείχνει την τελευταία εκδοχή που μπόρεσε να σχεδιάσει. Οι αλλαγές σας αποθηκεύονται κανονικά.
    notSaved: Δείχνει την τελευταία εκδοχή που μπόρεσε να σχεδιάσει. Οι τελευταίες αλλαγές σας δεν έχουν αποθηκευτεί.
    retry: Δοκιμή ξανά
    preview:
      title: Η προεπισκόπηση δεν σχεδιάστηκε
      description: Δεν άλλαξε τίποτα στο κατάστημά σας.
  readFailed:
    title: Κάποια στοιχεία δεν φορτώθηκαν
    description: Μια ενότητα της σελίδας, της κεφαλίδας ή του υποσέλιδου μπορεί να λείπει ή να φαίνεται άδεια. Δεν άλλαξε τίποτα σε όσα έχετε φτιάξει.
  sample: Δεδομένα δείγματος
  oneOfMany:
    account-page: Εδώ φαίνονται οι παραγγελίες. Οι άλλες σελίδες του λογαριασμού δεν έχουν δική τους προεπισκόπηση· οι ενότητές σας μπαίνουν κάτω από κάθε μία.
    sign-in: Εδώ φαίνεται η σύνδεση. Οι σελίδες για κωδικό με email, δεύτερο βήμα, νέο κωδικό πρόσβασης και επιβεβαίωση δεν έχουν δική τους προεπισκόπηση· οι ενότητές σας μπαίνουν κάτω από κάθε μία.
    sign-up: Εδώ φαίνεται η εγγραφή. Οι σελίδες για εγγραφή με passkey ή μέσω άλλου λογαριασμού δεν έχουν δική τους προεπισκόπηση· οι ενότητές σας μπαίνουν κάτω από κάθε μία.
  states:
    label: Τι δείχνει η σελίδα
    full: Με προϊόντα
    empty: Άδειο
    sold-out: Με εξαντλημένα
  unanswered:
    title: Κάτι λείπει από την προεπισκόπηση
    description: "Η σελίδα ζήτησε στοιχεία που τα δείγματα δεν έχουν. Στο κατάστημα εμφανίζεται κανονικά. Αν μας γράψετε, στείλτε και αυτό:"
  refused:
    title: Η σελίδα δεν αποθηκεύτηκε
    codes:
      too_many_queries: "Η σελίδα έχει {count} λίστες, ενώ επιτρέπονται έως {max}, και οι κρυμμένες ενότητες μετρούν. Αφαιρέστε μια ενότητα με λίστα προϊόντων, άρθρων ή κατηγοριών για να αποθηκευτεί."
  elsewhere:
    title: Αυτή η σελίδα δεν φτιάχνεται εδώ
    description: "Ο σύνδεσμος οδηγεί στο {path}, που δεν είναι σελίδα του επεξεργαστή."
  none:
    title: Δεν υπάρχει προεπισκόπηση
    description: Αυτή η σελίδα δεν εμφανίζεται μόνη της στο κατάστημα.
  records:
    product:
      empty:
        title: Δεν υπάρχει προϊόν για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε προϊόν. Προσθέστε ένα προϊόν για να τη δείτε εδώ.
      failed:
        title: Το προϊόν για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε προϊόν, και τα προϊόντα του καταστήματος δεν φορτώθηκαν.
    category:
      empty:
        title: Δεν υπάρχει κατηγορία για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία προϊόντων. Βάλτε προϊόντα σε μια κατηγορία για να τη δείτε εδώ.
      failed:
        title: Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία προϊόντων, και οι κατηγορίες του καταστήματος δεν φορτώθηκαν.
    blogPost:
      empty:
        title: Δεν υπάρχει άρθρο για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog. Δημοσιεύστε ένα άρθρο για να τη δείτε εδώ.
      failed:
        title: Το άρθρο για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog, και τα άρθρα του καταστήματος δεν φορτώθηκαν.
    blogCategory:
      empty:
        title: Δεν υπάρχει κατηγορία Blog για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία του Blog. Δημοσιεύστε ένα άρθρο σε μια κατηγορία για να τη δείτε εδώ.
      failed:
        title: Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία του Blog, και οι κατηγορίες του Blog δεν φορτώθηκαν.
    blogAuthor:
      empty:
        title: Δεν υπάρχει συντάκτης για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε συντάκτη του Blog. Δημοσιεύστε ένα άρθρο με συντάκτη για να τη δείτε εδώ.
      failed:
        title: Ο συντάκτης για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε συντάκτη του Blog, και οι συντάκτες του καταστήματος δεν φορτώθηκαν.
    contentPage:
      empty:
        title: Δεν υπάρχει κείμενο για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κείμενο του καταστήματος. Δημοσιεύστε ένα στις Σελίδες περιεχομένου για να τη δείτε εδώ.
      failed:
        title: Το κείμενο για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κείμενο του καταστήματος, και τα κείμενα δεν φορτώθηκαν.
en:
  label: Preview
  insert:
    below: "Add a section below {name}"
    above: "Add a section above {name}"
  frame: "Preview: {name}"
  editing:
    name: "Editing text: {name}"
    line: Type on the page. Enter to finish, Esc to leave it as it was.
    lines: Type on the page. Enter for a new line, Tab or a click outside the text to finish, Esc to leave it as it was.
    full: "The text takes up to {max} characters."
    refused: Your last words were not kept
  loading: Drawing the preview…
  assistantPreview: The assistant's preview
  devices:
    label: Preview width
    phone: Phone
    tablet: Tablet
    desktop: Desktop
    full: Full width
  failed:
    title: The preview didn't update
    description: It shows the last version it could draw. Your changes are still being saved.
    notSaved: It shows the last version it could draw. Your latest changes are not saved.
    retry: Try again
    preview:
      title: The preview could not be drawn
      description: Nothing has changed in your store.
  readFailed:
    title: Some content didn't load
    description: A section of the page, the header or the footer may be missing or look empty. Nothing you made has changed.
  sample: Sample data
  oneOfMany:
    account-page: You see the orders here. The account's other pages have no preview of their own; your sections go below each of them.
    sign-in: You see the sign-in here. The pages for a code by email, the second step, a new password and confirming have no preview of their own; your sections go below each of them.
    sign-up: You see the sign-up here. The pages for signing up with a passkey or another account have no preview of their own; your sections go below each of them.
  states:
    label: What the page shows
    full: With products
    empty: Empty
    sold-out: With sold out products
  unanswered:
    title: Something is missing from the preview
    description: "The page asked for data the samples don't have. Your store shows it as usual. If you write to us, include this:"
  refused:
    title: The page was not saved
    codes:
      too_many_queries: "The page has {count} lists, and {max} at most are allowed, hidden sections included. Remove a section with a list of products, posts or categories to save it."
  elsewhere:
    title: This page isn't built here
    description: "The link leads to {path}, which isn't a page of the editor."
  none:
    title: No preview
    description: This page isn't shown on its own in the store.
  records:
    product:
      empty:
        title: No product to preview on
        description: This page is shown on every product. Add a product to see it here.
      failed:
        title: The product to preview on didn't load
        description: This page is shown on every product, and the store's products couldn't be loaded.
    category:
      empty:
        title: No category to preview on
        description: This page is shown on every product category. Put products in a category to see it here.
      failed:
        title: The category to preview on didn't load
        description: This page is shown on every product category, and the store's categories couldn't be loaded.
    blogPost:
      empty:
        title: No post to preview on
        description: This page is shown inside every blog post. Publish a post to see it here.
      failed:
        title: The post to preview on didn't load
        description: This page is shown inside every blog post, and the store's posts couldn't be loaded.
    blogCategory:
      empty:
        title: No blog category to preview on
        description: This page is shown on every blog category. Publish a post in a category to see it here.
      failed:
        title: The blog category to preview on didn't load
        description: This page is shown on every blog category, and the blog's categories couldn't be loaded.
    blogAuthor:
      empty:
        title: No author to preview on
        description: This page is shown on every blog author. Publish a post with an author to see it here.
      failed:
        title: The author to preview on didn't load
        description: This page is shown on every blog author, and the store's authors couldn't be loaded.
    contentPage:
      empty:
        title: No text to preview on
        description: This page is shown on every text of the store. Publish one under Content pages to see it here.
      failed:
        title: The text to preview on didn't load
        description: This page is shown on every text of the store, and the texts couldn't be loaded.
</i18n>
