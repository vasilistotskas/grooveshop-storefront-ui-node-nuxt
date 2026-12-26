<script lang="ts" setup>
const { t } = useStoreI18n('components/Builder/Library')
const { blockLabel, blockOffer, presetOffer, formDesignOffer, mostText, categoryLabel, elementGroupLabel, featureLabel } = useBuilderLabels()
const library = useBuilderLibraryStore()
const store = useBuilderEditorStore()
const tenantStore = useTenantStore()
const { select } = useBuilderEditorView()
// On a phone the library takes the whole screen: a centred dialog taller than the screen clips its own title.
const { isMobile } = useDevice()

/** How many of the blocks used last are listed on top. */
const RECENT = 4

const open = computed({
  get: () => library.target !== null,
  set: (value) => {
    if (!value) library.close()
  },
})

/** The node the new block goes into, when the library adds a block rather than a section. */
const parent = computed(() => {
  const target = library.target
  const document = target && store.opened[target.documentKey]
  return target?.parentId !== undefined && document ? findBuilderNode(document.copy.draft, target.parentId) : undefined
})

const parentType = computed(() => parent.value && builderBlockType(parent.value))

/**
 * The same list as before while it offers the same: a save that is answered
 * hands the editor a new document, and the palette marks its first row again at
 * every new list, under whoever is on another with the arrow keys.
 */
const offers = computed<BuilderLibraryOffer[]>((before) => {
  const now = offersNow()
  return before?.length === now.length && now.every(({ definition, refusal, room }, at) => definition === before[at]!.definition && refusal === before[at]!.refusal && room === before[at]!.room) ? before : now
})
function offersNow(): BuilderLibraryOffer[] {
  const target = library.target
  const document = target && store.opened[target.documentKey]
  if (!target || !document) return []
  return builderLibraryOffers(document.copy, target.documentKey, { parentId: target.parentId }, builderEditorBlocks, feature => storeFeatureOn(tenantStore.config, feature), tenantStore.schemaName)
}

const query = ref('')
const searchField = computed(() => ({ 'icon': 'i-lucide-search', 'aria-label': t('search') }))
watch(() => library.target, () => {
  query.value = ''
})

/** What a row adds: a block as it comes, a ready kind of it (`presetNames` of the labels: an email of a form's line of text), or a ready form. */
interface LibraryPick {
  /** What the library remembers it by. */
  key: string
  said: ReturnType<typeof blockOffer>
  preset?: string
  design?: string
}

const picksOf = ({ definition: { type, presets }, room }: BuilderLibraryOffer): LibraryPick[] => [
  { key: type, said: blockOffer(type) },
  ...(presets ?? []).flatMap(({ id }) => {
    const said = presetOffer(type, id)
    return said ? [{ key: `${type}-${id}`, said, preset: id }] : []
  }),
  // A ready form goes deeper than the empty one: only where all of it fits.
  ...(type === 'form' ? [...builderFormDesigns].filter(([, { node }]) => builderNodeLevels(node) <= room).map(([design]) => ({ key: `${type}-${design}`, said: formDesignOffer(design), design })) : []),
]

/** The palette's row of an offer. */
const rowOf = (offer: BuilderLibraryOffer, pick: LibraryPick) => ({
  key: pick.key,
  type: offer.definition.type,
  label: pick.said.label,
  description: pick.said.description,
  refusal: refusalText(offer),
  // Said, and not the palette's `disabled`: the arrow keys skip a disabled row, and its reason with it.
  ...(offer.refusal && { 'aria-disabled': true }),
  onSelect: (event: Event) => {
    // The palette marks what is picked as chosen; here a row adds, or does nothing.
    event.preventDefault()
    void add(offer, pick)
  },
})
type LibraryRow = ReturnType<typeof rowOf>

/** Everything offered here, by name, with the group it is listed under. */
const entries = computed(() => offers.value
  .flatMap(offer => picksOf(offer).map(pick => ({ row: rowOf(offer, pick), texts: pick.said.texts, group: offer.definition.editor.category ?? builderElementGroup(offer.definition.type) })))
  .toSorted((a, b) => a.row.label.localeCompare(b.row.label)))

/** The same with what each is found by, worked out at the first letter typed. */
const searchable = computed(() => entries.value.map(({ row, texts }) => ({ row, ...builderLibraryTerms(texts()) })))
const found = computed(() => searchBuilderLibrary(searchable.value, query.value).map(({ row }) => row))

/** The groups that offer something, in the library's order; what belongs to one element only has no heading. */
const listed = computed(() => [
  { id: 'parts', label: undefined, of: undefined },
  ...BUILDER_BLOCK_CATEGORIES.map(name => ({ id: name, label: categoryLabel(name), of: name })),
  ...BUILDER_ELEMENT_GROUP_NAMES.map(name => ({ id: name, label: elementGroupLabel(name), of: name })),
].map(({ id, label, of }) => ({ id: `group-${id}`, label, items: entries.value.filter(({ group }) => group === of).map(({ row }) => row) }))
  .filter(({ items }) => items.length > 0))

/** One list, the best first, while something is searched for; else the groups, under what was used last, each row once. */
const groups = computed<{ id: string, label?: string, items: LibraryRow[] }[]>(() => {
  if (query.value.trim() !== '') return [{ id: 'found', items: found.value }]
  const [only, ...others] = listed.value
  if (!only || others.length === 0) return only ? [{ ...only, label: undefined }] : []
  const rows = entries.value.map(({ row }) => row)
  const recent = library.used.flatMap(key => rows.filter(row => row.key === key)).slice(0, RECENT)
  return [
    { id: 'recent', label: t('recent'), items: recent },
    ...listed.value.map(group => ({ ...group, items: group.items.filter(row => !recent.includes(row)) })),
  ].filter(({ items }) => items.length > 0)
})

function refusalText(offer: BuilderLibraryOffer): string | undefined {
  switch (offer.refusal) {
    case 'feature': return t('refusal.feature', { feature: featureLabel(offer.definition.feature!) })
    case 'perTemplate': return t('refusal.perTemplate', { count: offer.definition.limits.maxPerTemplate })
    case 'full': return t('refusal.full', { count: parentType.value ? builderEditorBlocks.get(parentType.value)?.limits.maxBlocks : 0 })
    case 'most': return mostText(offer.definition.type)
    case 'lists': return t('refusal.lists', { count: DATA_LIMITS.maxQueriesPerDocument })
    default: return undefined
  }
}

async function add(offer: BuilderLibraryOffer, { key, preset = BUILDER_DEFAULT_PRESET, design }: LibraryPick): Promise<void> {
  const target = library.target
  const document = target && store.opened[target.documentKey]
  if (!target || !document || offer.refusal || !store.canEdit) return
  const newId = () => crypto.randomUUID()
  const form = design && builderFormFromDesign(builderFormDesigns.get(design)!, { blocks: builderEditorBlocks, locales: tenantStore.availableLocales, newId })
  const id = form ? form.id : newId()
  const node = form ? form.node : builderPresetNode(offer.definition, preset, builderEditorBlocks, builderPresetText, id, newId)
  const copy = insertNode(document.copy, target, id, node)
  for (const [locale, texts] of Object.entries(form ? form.i18n : {})) copy.i18n[locale] = { ...copy.i18n[locale], ...texts }
  store.change(target.documentKey, copy)
  library.remember(key)
  library.close()
  await select(builderNodeRef(target.documentKey, id))
}
</script>

<template>
  <UModal
    v-model:open="open"
    :fullscreen="isMobile"
    :title="parentType ? t('titleBlock', { name: blockLabel(parentType) }) : t('titleSection')"
    :description="t('description')"
    :ui="{
      content: isMobile ? '' : `
        h-[80dvh]
        sm:max-w-2xl
      `,
      header: 'pe-12',
      body: `
        flex min-h-0 flex-1 flex-col overflow-hidden p-0
        sm:p-0
      `,
    }"
  >
    <template #body>
      <p
        role="status"
        class="sr-only"
      >
        {{ query.trim() === '' ? '' : t('count', { count: found.length }) }}
      </p>
      <UCommandPalette
        v-model:search-term="query"
        :groups="groups"
        ignore-filter
        :fuse="{ resultLimit: Infinity }"
        :input="searchField"
        :placeholder="t('placeholder')"
        :autofocus="!isMobile"
        class="min-h-0 flex-1"
        :ui="{
          item: `
            items-center gap-3
            data-highlighted:before:ring data-highlighted:before:ring-primary
          `,
          itemLabel: 'font-medium whitespace-normal',
          itemDescription: 'whitespace-normal',
        }"
      >
        <template #item-leading="{ item }">
          <span
            class="block w-20 shrink-0 overflow-hidden rounded-sm bg-muted"
            :class="item.refusal && 'opacity-50'"
          >
            <BuilderSchematic :type="item.type" />
          </span>
        </template>
        <template #item-description="{ item }">
          <span class="block">{{ item.description }}</span>
          <span
            v-if="item.refusal"
            class="mt-0.5 flex items-start gap-1 text-xs text-default"
          >
            <UIcon
              name="i-lucide-lock"
              class="mt-0.5 size-3 shrink-0"
            />
            {{ item.refusal }}
          </span>
        </template>
        <template #empty>
          <UEmpty
            icon="i-lucide-search-x"
            variant="naked"
            :title="t('none.title')"
            :description="t('none.description')"
          />
        </template>
      </UCommandPalette>
    </template>
  </UModal>
</template>

<i18n lang="yaml">
el:
  titleSection: Προσθήκη ενότητας
  titleBlock: "Προσθήκη στο «{name}»"
  description: Διαλέξτε τι θα προστεθεί. Θα εμφανιστεί αμέσως στην προεπισκόπηση, έτοιμο να το αλλάξετε.
  search: Αναζήτηση
  placeholder: Αναζήτηση, π.χ. κουμπί ή φωτογραφία
  recent: Τελευταία που βάλατε
  count: "Αποτελέσματα: {count}"
  refusal:
    feature: "Χρειάζεται {feature}, που είναι κλειστό σε αυτό το κατάστημα."
    perTemplate: "Η σελίδα έχει ήδη όσα επιτρέπονται ({count})."
    full: "Δεν χωράει άλλο ({count} το πολύ)."
    lists: "Η σελίδα έχει ήδη όσες λίστες επιτρέπονται ({count})."
  none:
    title: Τίποτα δεν ταιριάζει
    description: Δοκιμάστε μια πιο απλή λέξη.
en:
  titleSection: Add a section
  titleBlock: "Add to “{name}”"
  description: Pick what to add. It appears in the preview right away, ready to change.
  search: Search
  placeholder: Search, for example button or photo
  recent: Added last
  count: "Results: {count}"
  refusal:
    feature: "Needs {feature}, which is off for this store."
    perTemplate: "The page already has as many as it may ({count})."
    full: "There's no room for more ({count} at most)."
    lists: "The page already has as many lists as it may ({count})."
  none:
    title: Nothing matches
    description: Try a simpler word.
</i18n>
