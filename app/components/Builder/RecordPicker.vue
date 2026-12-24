<script lang="ts" setup>
const props = defineProps<{
  /** The kinds of record it offers, in the order the results are grouped. */
  kinds: readonly PickerRefKind[]
  /** The record chosen, or none. */
  value: BuilderRecordRef | undefined
  /** The setting's name, for the control's accessible name. */
  label: string
  /** Whether the choice may be cleared: a setting that may be left empty. */
  clearable: boolean
  disabled: boolean
}>()

const emit = defineEmits<{
  update: [value: BuilderRecordRef | undefined]
}>()

const { t } = useStoreI18n('components/Builder/RecordPicker')
const appConfig = useAppConfig()

/** One record among the choices, as `USelectMenu` takes it. */
interface RecordItem {
  /** `<kind>:<id>` (`builderRecordKey`). */
  value: string
  label: string
  description?: string
  ref: BuilderRecordRef
}

const searchTerm = ref('')
const query = refDebounced(computed(() => searchTerm.value.trim()), BUILDER_LINK_SEARCH_DELAY_MS)

// Django answers a term shorter than its minimum with no results, so the
// picker asks once something is typed and leaves the rest to it.
const { data: found, status: searchStatus, refresh: searchAgain } = useLazyApi('/api/builder/link-search', {
  query: computed(() => ({ q: query.value, kinds: props.kinds.join(',') })),
  enabled: computed(() => query.value !== ''),
})

// The chosen record's name: a stored link holds only its kind and id.
const { data: labels, status: labelStatus } = useLazyApi('/api/builder/link-labels', {
  query: computed(() => props.value ? builderRecordLabelsQuery(props.value) : {}),
  enabled: computed(() => props.value !== undefined),
})

const current = computed(() => props.value ? builderRecordLabel(labels.value ?? undefined, props.value) : undefined)

/** The chosen record as the menu shows it: by its name once known, by its kind and id until then. */
const selected = computed<RecordItem | undefined>(() => {
  const ref = props.value
  if (!ref) return undefined
  return { value: builderRecordKey(ref), label: current.value?.label ?? t(`record.${ref.kind}`, { id: ref.id }), ref }
})

/** Whether the chosen record can no longer be linked (unpublished, inactive or gone): a publish that still names it is refused. */
const unavailable = computed(() => labelStatus.value === 'success' && props.value !== undefined && current.value?.active !== true)

const items = computed(() => builderRecordGroups(found.value?.results ?? []).map(({ kind, results }) => [
  { type: 'label' as const, label: t(`kinds.${kind}`) },
  ...results.flatMap((result): RecordItem[] => {
    const ref = builderRecordRefOf(result.kind, result.id)
    return ref ? [{ value: builderRecordKey(ref), label: result.label ?? result.slug, description: result.slug, ref }] : []
  }),
]))

/**
 * The record picked, as a plain value: the menu hands back its item through
 * Vue's reactivity, and a proxy cannot be cloned into the working copy.
 */
function choose(item: RecordItem | null | undefined): void {
  emit('update', item ? builderRecordRefOf(item.ref.kind, item.ref.id) : undefined)
}

/**
 * Whether the choice can be cleared now. The clearing is a button beside the
 * menu, not the menu's own `clear`: that one sits inside the menu's trigger,
 * a button itself, so Nuxt UI keeps it out of the tab order (`tabindex="-1"`)
 * and unnamed, and a keyboard could never clear a choice.
 */
const canClear = computed(() => props.clearable && !props.disabled && props.value !== undefined)
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex items-center gap-1">
      <USelectMenu
        v-model:search-term="searchTerm"
        :model-value="selected"
        :items="items"
        by="value"
        ignore-filter
        :loading="searchStatus === 'pending' || labelStatus === 'pending'"
        :placeholder="t('placeholder')"
        :search-input="{ placeholder: t('search') }"
        :aria-label="label"
        :disabled="disabled"
        class="w-full min-w-0"
        @update:model-value="choose"
      >
        <template #empty="{ searchTerm: term }">
          <template v-if="term.trim() === ''">
            {{ t('typeToSearch') }}
          </template>
          <!-- What the last search answered says nothing of a term not asked about yet. -->
          <template v-else-if="term.trim() !== query">
            {{ t('searching') }}
          </template>
          <div
            v-else-if="searchStatus === 'error'"
            class="flex flex-col items-center gap-1"
          >
            <span role="alert">{{ t('searchFailed') }}</span>
            <UButton
              color="neutral"
              variant="link"
              size="xs"
              :label="t('retry')"
              @click="() => searchAgain()"
            />
          </div>
          <template v-else>
            {{ searchStatus === 'success' ? t('noResults') : t('searching') }}
          </template>
        </template>
      </USelectMenu>
      <UTooltip
        v-if="canClear"
        :text="t('clear', { label })"
      >
        <UButton
          :icon="appConfig.ui.icons.close"
          color="neutral"
          variant="ghost"
          :aria-label="t('clear', { label })"
          @click="() => choose(null)"
        />
      </UTooltip>
    </div>
    <p
      v-if="unavailable"
      class="flex items-center gap-1 text-xs text-warning"
    >
      <UIcon
        name="i-lucide-triangle-alert"
        class="size-3.5 shrink-0"
      />
      {{ t('unavailable') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  placeholder: Επιλέξτε…
  search: Αναζήτηση με όνομα ή διεύθυνση
  typeToSearch: Πληκτρολογήστε για αναζήτηση.
  noResults: Δεν βρέθηκε τίποτα.
  searching: Αναζήτηση…
  searchFailed: Η αναζήτηση δεν είναι διαθέσιμη τώρα.
  retry: Δοκιμάστε ξανά
  unavailable: Δεν είναι πια διαθέσιμο· η δημοσίευση δεν γίνεται μέχρι να το αλλάξετε ή να το αφαιρέσετε.
  clear: "Καθαρισμός: {label}"
  kinds:
    product: Προϊόντα
    category: Κατηγορίες
    blogPost: Άρθρα
    blogCategory: Κατηγορίες Blog
    page: Σελίδες
    contentPage: Σελίδες περιεχομένου
    topic: Newsletter
  record:
    product: "Προϊόν #{id}"
    category: "Κατηγορία #{id}"
    blogPost: "Άρθρο #{id}"
    blogCategory: "Κατηγορία Blog #{id}"
    page: "Σελίδα «{id}»"
    contentPage: "Σελίδα περιεχομένου «{id}»"
    topic: "Newsletter #{id}"
en:
  placeholder: Choose…
  search: Search by name or address
  typeToSearch: Type to search.
  noResults: Nothing found.
  searching: Searching…
  searchFailed: Search is not available right now.
  retry: Try again
  unavailable: No longer available; publishing is refused until you change or remove it.
  clear: "Clear: {label}"
  kinds:
    product: Products
    category: Categories
    blogPost: Blog posts
    blogCategory: Blog categories
    page: Pages
    contentPage: Content pages
    topic: Newsletters
  record:
    product: "Product #{id}"
    category: "Category #{id}"
    blogPost: "Blog post #{id}"
    blogCategory: "Blog category #{id}"
    page: "Page “{id}”"
    contentPage: "Content page “{id}”"
    topic: "Newsletter #{id}"
</i18n>
