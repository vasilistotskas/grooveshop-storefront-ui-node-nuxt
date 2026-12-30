<script lang="ts" setup>
const props = defineProps<{
  session: BuilderSessionInfo
}>()

const emit = defineEmits<{
  signOut: []
}>()

const { t } = useStoreI18n('components/Builder/Editor')

const store = useBuilderEditorStore()
const autosave = useBuilderAutosaveStore()
const assistant = useBuilderAssistantStore()
const toast = useToast()
const { documentKey, settingAsked, openDocument } = useBuilderEditorView()
const { selection, move } = useBuilderSelection()
const { nodeLabel, documentLabel } = useBuilderLabels()

/**
 * A pane as a drawer, below the width that fits it beside the preview. From
 * that width up the drawer is hidden by its styles alone: one open there is a
 * dialog nobody sees, which hides the whole editor from a screen reader. The
 * query is Tailwind's `lg` turned round, in rem as it is there: in pixels the
 * two part for staff with a larger browser font, whose buttons open nothing.
 */
const drawers = useMediaQuery('(width < 64rem)')
function drawer() {
  const opened = ref(false)
  return computed({
    get: () => drawers.value && opened.value,
    set: (value: boolean) => { opened.value = value && drawers.value },
  })
}
const outlineOpen = drawer()
const settingsOpen = drawer()

// The assistant lives in the settings pane, beside the settings: whatever opens
// it (the shortcut, the buttons, the canvas) opens that drawer on a narrow screen.
const pane = computed({
  get: () => assistant.open ? 'assistant' : 'settings',
  set: (value: string) => { assistant.open = value === 'assistant' },
})
const paneTabs = computed(() => [
  { label: t('settings.title'), value: 'settings', icon: 'i-lucide-sliders-horizontal' },
  { label: t('assistant'), value: 'assistant', icon: 'i-lucide-sparkles' },
])
watch(() => assistant.focusRequests, () => {
  settingsOpen.value = true
})
// A setting asked for on the canvas is shown in the settings, wherever they are.
watch(settingAsked, (asked) => {
  if (!asked) return
  pane.value = 'settings'
  settingsOpen.value = true
})
onMounted(() => {
  if (store.canEdit) void assistant.load()
})
// Picking another section gives the assistant's ask back to the section.
watch(() => selection.value && `${selection.value.documentKey}/${selection.value.nodeId}`, () => {
  assistant.wholePage = false
})

// The library opens over everything: on a narrow screen the drawer it was
// opened from closes, so what is added lands in view of the preview.
const library = useBuilderLibraryStore()
onBeforeUnmount(() => {
  assistant.reset()
  assistant.dropGiven()
  library.reset()
})
watch(() => library.target, (target) => {
  if (!target) return
  outlineOpen.value = false
  settingsOpen.value = false
})
/** The preview fills its pane edge to edge; the states before it keep the panel's padding. The panel's own least height is the window's, which under the top bar would leave its end out of sight. */
const previewPanelUi = computed(() => ({ root: 'min-h-0', ...(store.status === 'ready' && { body: 'gap-0 overflow-hidden p-0 sm:gap-0 sm:p-0' }) }))

watch(() => props.session.staff, (staff) => {
  store.staffId = staff.id
  store.role = staff.role
}, { immediate: true })
watch(documentKey, key => store.open(key), { immediate: true })

/** Undo and redo land on the document they changed, so the change is in view. */
async function step(direction: 'undo' | 'redo'): Promise<void> {
  const key = direction === 'undo' ? store.undo() : store.redo()
  if (key && parseBuilderDocumentKey(key).kind !== 'group' && key !== documentKey.value) await openDocument(key)
}

// Not while typing: a text field keeps its own undo (`usingInput` is off).
defineShortcuts(computed(() => withGreekKeys({
  meta_z: store.canUndo ? () => step('undo') : undefined,
  meta_shift_z: store.canRedo ? () => step('redo') : undefined,
  meta_y: store.canRedo ? () => step('redo') : undefined,
  // Also while typing: it is how the prompt is reached from anywhere.
  meta_k: store.canEdit ? { usingInput: true, handler: assistant.show } : undefined,
  alt_arrowup: selection.value?.canMoveUp && store.canEdit ? () => move(-1) : undefined,
  alt_arrowdown: selection.value?.canMoveDown && store.canEdit ? () => move(1) : undefined,
})))

// Every move is said, however it was made (the toolbar, a shortcut, a drag
// in the outline): where the node went, of how many. The same words twice
// in a row are cleared first, or the live region would not change.
const announcer = useAnnouncer()
watch(() => store.moved, async (moved) => {
  const draft = moved && store.opened[moved.documentKey]?.copy.draft
  const node = moved && draft ? findBuilderNode(draft, moved.nodeId) : undefined
  if (!moved || !node) return
  const text = t('moved', { name: nodeLabel(node), position: moved.index + 1, count: moved.count })
  if (announcer.message.value === text) {
    announcer.set('')
    await nextTick()
  }
  announcer.polite(text)
})

// A plan that waits for the person's answer is said once, as it comes, here where something always
// stands: the panel that shows it may be closed. Whoever is in the panel is taken to the plan by it.
// The notice passes, or it would cover a phone's menu; the bar's button goes on saying it (`TopBar`).
let planNotice: string | number | undefined
/** Takes back the notice this editor put up, and no other: `remove` takes away what has the id 200 ms later, a notice made since too. */
function takeBackPlanNotice(): void {
  if (planNotice !== undefined) toast.remove(planNotice)
  planNotice = undefined
}
const assistantShown = computed(() => assistant.open && (!drawers.value || settingsOpen.value))
watch(() => assistant.review !== undefined, (arrived) => {
  if (!arrived) return
  if (!assistantShown.value) {
    planNotice = toast.add({
      title: t('planWaits.title'),
      description: t('planWaits.description', { page: documentLabel(assistant.review!.documentKey) }),
      color: 'info',
      icon: 'i-lucide-sparkles',
      actions: [{ label: t('planWaits.open'), color: 'info', variant: 'outline', onClick: () => assistant.show() }],
    }).id
  }
  else if (!document.activeElement?.closest('[data-builder-assistant]')) {
    announcer.polite(t('planWaits.title'))
  }
})
watch(() => assistantShown.value || !assistant.review, (answered) => {
  if (answered) takeBackPlanNotice()
})
onBeforeUnmount(takeBackPlanNotice)

// Moving a section is no typing: work Django does not hold yet keeps the page from loading again by itself.
usePageHold().holdWhile(() => autosave.overall !== 'saved')
// Leaving the page saves what waits for the autosave delay.
useEventListener(window, 'pagehide', () => autosave.flush())
useEventListener(document, 'visibilitychange', () => {
  if (document.visibilityState === 'hidden') autosave.flush()
})

// The staff token is never renewed: say so before it ends.
const { start: warnBeforeExpiry } = useTimeoutFn(() => {
  toast.add({ title: t('expiring.title'), description: t('expiring.description'), color: 'warning', icon: 'i-lucide-clock', duration: 0 })
}, () => Math.max(0, Date.parse(props.session.expiresAt) - Date.now() - BUILDER_SESSION_WARNING_MS), { immediate: false })
onMounted(warnBeforeExpiry)

watch(() => autosave.overall, (state) => {
  if (state === 'invalid') {
    toast.add({ title: t('invalid.title'), description: t('invalid.description'), color: 'error', icon: 'i-lucide-circle-alert' })
  }
  else if (state === 'failed') {
    toast.add({ title: t('failed.title'), description: t('failed.description'), color: 'error', icon: 'i-lucide-circle-alert' })
  }
})
</script>

<template>
  <BuilderTopBar
    :session="session"
    @sign-out="emit('signOut')"
    @open-outline="() => { outlineOpen = true }"
    @open-settings="() => { settingsOpen = true }"
  />

  <UDashboardGroup
    unit="px"
    :persistent="false"
    :ui="{ base: 'relative flex min-h-0 flex-1 overflow-hidden' }"
  >
    <UDashboardSidebar
      id="builder-outline"
      v-model:open="outlineOpen"
      resizable
      :toggle="false"
      :min-size="BUILDER_OUTLINE_PANE.min"
      :default-size="BUILDER_OUTLINE_PANE.default"
      :max-size="BUILDER_OUTLINE_PANE.max"
      :ui="{ root: 'min-h-0', header: 'h-12 justify-between', body: 'px-2 py-3' }"
    >
      <template #header>
        <h2 class="text-sm font-semibold">
          {{ t('outline.title') }}
        </h2>
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="sm"
          class="lg:hidden"
          :aria-label="t('outline.close')"
          @click="() => { outlineOpen = false }"
        />
      </template>
      <BuilderOutline v-if="store.status === 'ready'" />
      <template #footer>
        <div class="flex w-full flex-col gap-2">
          <BuilderNodeActions />
          <BuilderWhatsNew />
        </div>
      </template>
    </UDashboardSidebar>

    <UDashboardPanel
      id="builder-preview"
      :ui="previewPanelUi"
    >
      <template #header>
        <UAlert
          v-if="autosave.overall === 'signedOut'"
          icon="i-lucide-log-out"
          color="error"
          variant="subtle"
          :title="t('signedOut.title')"
          :description="t('signedOut.description')"
          class="rounded-none"
        />
        <BuilderPresenceNotice />
        <BuilderRecoveryNotice v-if="store.status === 'ready'" />
      </template>
      <template #body>
        <BuilderCanvas
          v-if="store.status === 'ready'"
          :document-key="documentKey"
          @step="step"
        />
        <div
          v-else
          class="flex flex-1 items-center justify-center"
          role="status"
        >
          <UEmpty
            v-if="store.status === 'idle' || store.status === 'loading'"
            loading
            variant="naked"
            :title="t('loading')"
          />
          <UEmpty
            v-else-if="store.status === 'notFound'"
            icon="i-lucide-file-question"
            :title="t('notFound.title')"
            :description="t('notFound.description')"
            :actions="documentKey === BUILDER_EDITOR_HOME_DOCUMENT
              ? []
              : [{ label: t('notFound.home'), color: 'neutral', variant: 'outline', onClick: () => openDocument(BUILDER_EDITOR_HOME_DOCUMENT) }]"
          />
          <UEmpty
            v-else-if="store.status === 'unreadable'"
            icon="i-lucide-file-warning"
            :title="t('unreadable.title')"
            :description="t('unreadable.description')"
          />
          <UEmpty
            v-else-if="store.status === 'error'"
            icon="i-lucide-cloud-off"
            :title="t('error.title')"
            :description="t('error.description')"
            :actions="[{ label: t('error.retry'), color: 'neutral', variant: 'outline', onClick: () => store.open(documentKey) }]"
          />
        </div>
      </template>
    </UDashboardPanel>

    <UDashboardSidebar
      id="builder-settings"
      v-model:open="settingsOpen"
      side="right"
      resizable
      :toggle="false"
      :min-size="BUILDER_SETTINGS_PANE.min"
      :default-size="BUILDER_SETTINGS_PANE.default"
      :max-size="BUILDER_SETTINGS_PANE.max"
      :ui="{ root: 'min-h-0',
             header: 'h-12 justify-between',
             body: assistant.open ? `p-0` : `px-4 py-3` }"
    >
      <template #header>
        <UTabs
          v-if="store.canEdit"
          v-model="pane"
          :items="paneTabs"
          :content="false"
          size="sm"
          class="min-w-0 flex-1"
        />
        <h2
          v-else
          class="text-sm font-semibold"
        >
          {{ t('settings.title') }}
        </h2>
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="sm"
          class="lg:hidden"
          :aria-label="t('settings.close')"
          @click="() => { settingsOpen = false }"
        />
      </template>
      <BuilderAssistant v-if="assistant.open && store.canEdit" />
      <BuilderInspector v-else-if="store.status === 'ready'" />
    </UDashboardSidebar>
  </UDashboardGroup>

  <BuilderConflictDialog />
  <BuilderLibrary v-if="store.status === 'ready'" />
</template>

<i18n lang="yaml">
el:
  moved: "{name}: μετακινήθηκε στη θέση {position} από {count}"
  assistant: Βοηθός
  planWaits:
    title: Ένα πλάνο σελίδας περιμένει την απάντησή σας
    description: "Ο βοηθός πρότεινε τις ενότητες για: {page}. Δεν έχει φτιαχτεί ακόμη τίποτα."
    open: Δείτε το πλάνο
  settings:
    title: Ρυθμίσεις
    close: Κλείσιμο των ρυθμίσεων
  expiring:
    title: Η σύνδεση λήγει σε λίγα λεπτά
    description: Οι αλλαγές σας αποθηκεύονται. Για να συνεχίσετε μετά, ανοίξτε ξανά τον επεξεργαστή από τη διαχείριση του καταστήματος.
  signedOut:
    title: Η σύνδεση έληξε
    description: Όσα δεν αποθηκεύτηκαν κρατήθηκαν σε αυτή τη συσκευή. Ανοίξτε ξανά τον επεξεργαστή από τη διαχείριση του καταστήματος για να τα επαναφέρετε.
  invalid:
    title: Η αλλαγή δεν αποθηκεύτηκε
    description: Το κατάστημα δεν τη δέχτηκε. Αναιρέστε την ή διορθώστε την ενότητα και θα αποθηκευτεί ξανά.
  failed:
    title: Η αποθήκευση απέτυχε
    description: Οι αλλαγές σας είναι ακόμη εδώ. Δοκιμάστε ξανά σε λίγο.
  outline:
    title: Δομή σελίδας
    close: Κλείσιμο της δομής
  loading: Άνοιγμα της σελίδας…
  notFound:
    title: Η σελίδα δεν βρέθηκε
    description: Το κατάστημα δεν έχει αυτή τη σελίδα. Μπορεί να διαγράφηκε.
    home: Άνοιγμα της αρχικής σελίδας
  unreadable:
    title: Η σελίδα δεν ανοίγει
    description: Γράφτηκε σε μορφή που αυτή η έκδοση του επεξεργαστή δεν διαβάζει. Δεν αλλάξαμε τίποτα σε αυτήν.
  error:
    title: Η σελίδα δεν φορτώθηκε
    description: Δεν ήταν δυνατή η σύνδεση με το κατάστημα.
    retry: Δοκιμάστε ξανά
en:
  moved: "{name} moved to position {position} of {count}"
  assistant: Assistant
  planWaits:
    title: A page's plan waits for your answer
    description: "The assistant proposed the sections for {page}. Nothing has been built yet."
    open: See the plan
  settings:
    title: Settings
    close: Close the settings
  expiring:
    title: Your session ends in a few minutes
    description: Your changes are being saved. To carry on afterwards, open the editor again from your store's admin.
  signedOut:
    title: Your session has ended
    description: What was not saved is kept on this device. Open the editor again from your store's admin to restore it.
  invalid:
    title: The change was not saved
    description: The store refused it. Undo it, or fix the section, and it will be saved again.
  failed:
    title: Saving failed
    description: Your changes are still here. Try again in a moment.
  outline:
    title: Page outline
    close: Close the outline
  loading: Opening the page…
  notFound:
    title: Page not found
    description: The store has no such page. It may have been deleted.
    home: Open the home page
  unreadable:
    title: This page can't be opened
    description: It was written in a format this version of the editor can't read. Nothing in it was changed.
  error:
    title: The page didn't load
    description: The store couldn't be reached.
    retry: Try again
</i18n>
