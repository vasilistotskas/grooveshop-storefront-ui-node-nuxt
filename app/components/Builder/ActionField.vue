<script lang="ts" setup>
/**
 * What a button does: it follows a link, or it does something on the page to
 * a product or an offer the merchant picks, or opens one of the page's windows,
 * chosen by its title (`builderField.action`). One control
 * for both, because a button holds one of them: choosing a kind changes
 * nothing until its target is picked, so what is saved always works.
 */
const props = defineProps<{
  /** The setting's name, for the controls' accessible names. */
  label: string
  /** The stored action. */
  value: unknown
  /** The stored link. */
  link: unknown
  /** What the link it may hold instead is called; none where it may hold no link. */
  linkLabel?: string
  disabled: boolean
}>()

const emit = defineEmits<{
  /** The new action, or `undefined` for none. */
  'update': [value: { kind: BuilderActionKind } & Record<string, unknown> | undefined]
  'update-link': [value: BuilderLink | undefined]
}>()

const { t } = useStoreI18n('components/Builder/ActionField')
const tenantStore = useTenantStore()
const store = useBuilderEditorStore()
const { selected } = useBuilderEditorView()
const { nodeLabel, blockLabel } = useBuilderLabels()

const KINDS = Object.keys(BUILDER_ACTION_TARGETS) as BuilderActionKind[]
const stored = computed(() => {
  const value = typeof props.value === 'object' && props.value !== null ? props.value as Record<string, unknown> : undefined
  const kind = KINDS.find(known => known === value?.kind)
  return kind ? { kind, id: value?.[BUILDER_ACTION_TARGETS[kind]] } : undefined
})

type Mode = 'link' | BuilderActionKind
const mode = ref<Mode>(stored.value?.kind ?? 'link')
// An undo, or another person's edit, moves the control with what is stored.
watch(() => stored.value?.kind, (kind) => {
  mode.value = kind ?? 'link'
})

const place = computed(() => selected.value ? parseBuilderNodeRef(selected.value) : undefined)
/** Whether a button of the page being edited may do it (the checkout keeps its cart still). */
const pageTakes = (kind: BuilderActionKind) => pageTakesAction(place.value && parseBuilderDocumentKey(place.value.documentKey).name, kind)
const refused = computed(() => mode.value !== 'link' && !pageTakes(mode.value))

/** What the store can do on this page, and what is stored though it cannot. */
const modes = computed(() => [
  ...props.linkLabel !== undefined ? [{ label: t('mode.link'), value: 'link' as const }] : [],
  ...KINDS
    .filter(kind => kind === stored.value?.kind || (pageTakes(kind) && actionAvailable(kind, feature => storeFeatureOn(tenantStore.config, feature))))
    .map(kind => ({ label: t(`mode.${kind}`), value: kind })),
])

/** The id the kind on screen holds: none while its target is still to be picked. */
const target = computed(() => stored.value?.kind === mode.value && typeof stored.value.id === 'number' ? stored.value.id : undefined)

/** The windows of the page being edited that this button may open, each by its title: not the one it stands in, which is open already. Two of one title are told apart by their number. */
const windows = computed(() => {
  const ref = place.value
  const draft = ref && store.opened[ref.documentKey]?.copy.draft
  if (!draft) return []
  const openable = openableWindows(draft)
  const found = builderDocumentNodes(draft).filter(({ id, node }) => (BUILDER_WINDOW_TYPES as readonly string[]).includes(builderBlockType(node)) && !builderSubtreeIds(draft, id).includes(ref.nodeId))
  const names = found.map(({ node }) => nodeLabel(node))
  return found.map(({ id }, index) => {
    const name = names[index]!
    const same = names.slice(0, index).filter(other => other === name).length
    return { value: id, label: names.indexOf(name) === names.lastIndexOf(name) ? name : `${name} (${same + 1})`, hidden: !builderNodeShown(draft, id), empty: !openable.has(id) }
  })
})
const windowId = computed(() => stored.value?.kind === 'openWindow' && mode.value === 'openWindow' ? stored.value.id as string | undefined : undefined)
const opens = computed(() => windows.value.find(({ value }) => value === windowId.value))
/** What is wrong with the window it opens, or what is missing: on the page such a button is not drawn. */
const windowNote = computed(() => {
  if (windows.value.length === 0) return t('noWindow', { window: blockLabel('modal'), panel: blockLabel('slideover') })
  if (windowId.value === undefined) return t('untilWindow')
  if (!opens.value) return t('windowGone')
  if (opens.value.hidden) return t('windowHidden')
  return opens.value.empty ? t('windowEmpty') : undefined
})
const setWindow = (id: unknown) => {
  if (typeof id === 'string') emit('update', { kind: 'openWindow', [BUILDER_ACTION_TARGETS.openWindow]: id })
}

function setMode(next: unknown): void {
  const chosen = modes.value.find(({ value }) => value === next)?.value
  if (!chosen || chosen === mode.value) return
  const held = stored.value
  mode.value = chosen
  // Two kinds on one kind of record: the record chosen stays.
  if (chosen !== 'link' && held && BUILDER_ACTION_TARGETS[chosen] === BUILDER_ACTION_TARGETS[held.kind] && typeof held.id === 'number') setTarget(held.id)
  else if (chosen === 'link' && held) emit('update', undefined)
}

function setTarget(id: number): void {
  if (mode.value !== 'link') emit('update', { kind: mode.value, [BUILDER_ACTION_TARGETS[mode.value]]: id })
}

function setProduct(ref: BuilderRecordRef | undefined): void {
  if (ref?.kind === 'product') setTarget(ref.id)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <USelect
      :model-value="mode"
      :items="modes"
      :aria-label="label"
      :disabled="disabled"
      class="w-full"
      @update:model-value="setMode"
    />
    <BuilderLinkField
      v-if="mode === 'link'"
      :label="linkLabel ?? ''"
      :value="link"
      :required="false"
      :disabled="disabled"
      @update="next => emit('update-link', next)"
    />
    <BuilderOfferPicker
      v-else-if="mode === 'copyCode'"
      :value="target"
      :disabled="disabled"
      @update="setTarget"
    />
    <USelect
      v-else-if="mode === 'openWindow' && windows.length"
      :model-value="opens?.value"
      :items="windows"
      :aria-label="t('pickWindow')"
      :placeholder="t('pickWindow')"
      :disabled="disabled"
      class="w-full"
      @update:model-value="setWindow"
    />
    <BuilderRecordPicker
      v-else-if="mode !== 'openWindow'"
      :kinds="['product']"
      :value="target === undefined ? undefined : { kind: 'product', id: target }"
      :label="t('pickProduct')"
      :clearable="false"
      :disabled="disabled"
      @update="setProduct"
    />
    <p
      v-if="refused"
      class="text-xs text-muted"
    >
      {{ t('refused') }}
    </p>
    <p
      v-else-if="mode === 'openWindow' && windowNote"
      class="text-xs text-muted"
    >
      {{ windowNote }}
    </p>
    <p
      v-else-if="mode !== 'link' && mode !== 'openWindow' && target === undefined"
      class="text-xs text-muted"
    >
      {{ t(mode === 'copyCode' ? 'untilOffer' : 'untilProduct') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  mode:
    link: Ανοίγει έναν σύνδεσμο
    addToCart: Προσθέτει ένα προϊόν στο καλάθι
    addToFavourites: Προσθέτει ένα προϊόν στα αγαπημένα
    copyCode: Αντιγράφει τον κωδικό μιας προσφοράς
    openWindow: Ανοίγει ένα παράθυρο της σελίδας
  pickProduct: Ποιο προϊόν
  pickWindow: Ποιο παράθυρο
  untilWindow: Το κουμπί αλλάζει μόλις διαλέξετε παράθυρο.
  noWindow: "Η σελίδα δεν έχει παράθυρο. Προσθέστε πρώτα «{window}» ή «{panel}» σε μια ελεύθερη ενότητα."
  windowGone: Το παράθυρο που άνοιγε δεν υπάρχει πια και το κουμπί δεν εμφανίζεται στη σελίδα. Διαλέξτε άλλο.
  windowHidden: Αυτό το παράθυρο είναι κρυφό και το κουμπί δεν εμφανίζεται στη σελίδα.
  windowEmpty: Αυτό το παράθυρο δεν έχει ακόμη τίτλο ή περιεχόμενο και το κουμπί δεν εμφανίζεται στη σελίδα.
  untilProduct: Το κουμπί αλλάζει μόλις διαλέξετε προϊόν.
  untilOffer: Το κουμπί αλλάζει μόλις διαλέξετε προσφορά.
  refused: Σε αυτή τη σελίδα το καλάθι μένει όπως είναι, για να μη γίνει η παραγγελία δύο φορές, και το κουμπί δεν εμφανίζεται. Διαλέξτε κάτι άλλο.
en:
  mode:
    link: Opens a link
    addToCart: Adds a product to the cart
    addToFavourites: Adds a product to the favourites
    copyCode: Copies the code of an offer
    openWindow: Opens a window of the page
  pickProduct: Which product
  pickWindow: Which window
  untilWindow: The button changes once you pick a window.
  noWindow: 'The page has no window. First add a "{window}" or a "{panel}" to a free section.'
  windowGone: The window it opened is no longer there, and the button does not show on the page. Pick another.
  windowHidden: This window is hidden, and the button does not show on the page.
  windowEmpty: This window has no title or nothing in it yet, and the button does not show on the page.
  untilProduct: The button changes once you pick a product.
  untilOffer: The button changes once you pick an offer.
  refused: On this page the cart stays as it is, so that an order is never placed twice, and the button does not show. Pick something else.
</i18n>
