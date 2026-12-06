<script lang="ts" setup>
import type { LanguageFormState } from '~/stores/builderBrandGuide'

/**
 * The store's brand voice panel in the page editor: form of address (governs
 * Greek copy), never-translate terms, per-language writing rules (about, tone,
 * avoid, examples) driven by Django's `limits` and `servedLanguages`, explicit
 * Save with optimistic concurrency (`If-Match` / 409 conflict modal), and
 * revision history with read-only snapshot preview and restore.
 */
const { t, locale } = useStoreI18n('components/Builder/BrandVoicePanel')
const toast = useToast()
const { notify } = useApiError()
const editor = useBuilderEditorStore()
const brandGuide = useBuilderBrandGuideStore()

const disabled = computed(() => !editor.canEdit)
const guide = computed(() => brandGuide.guide)
const limits = computed(() => guide.value?.limits)
const servedLanguages = computed(() => guide.value?.servedLanguages ?? [])

const activeLang = ref<string>('')
const fieldErrors = ref<Record<string, string>>({})

function languageName(code: string): string {
  return toUiLocales([code])[0]?.name ?? code.toUpperCase()
}

watch(servedLanguages, (langs) => {
  if (!langs.includes(activeLang.value)) {
    activeLang.value = langs[0] ?? Object.keys(brandGuide.form.languages)[0] ?? ''
  }
}, { immediate: true })

onMounted(() => {
  void brandGuide.load()
  void brandGuide.loadHistory()
})

const formOfAddressItems = computed(() => [
  {
    value: 'formal' as const,
    label: t('formOfAddress.formal.label'),
    description: t('formOfAddress.formal.description'),
  },
  {
    value: 'informal' as const,
    label: t('formOfAddress.informal.label'),
    description: t('formOfAddress.informal.description'),
  },
])

const languageTabs = computed(() => servedLanguages.value.map(code => ({
  label: languageName(code),
  value: code,
})))

const currentLanguage = computed<LanguageFormState | undefined>(() => brandGuide.form.languages[activeLang.value])

function addExample(lang: string): void {
  const entry = brandGuide.form.languages[lang]
  if (!entry || !limits.value || entry.examples.length >= limits.value.maxExamples) return
  entry.examples.push('')
}

function removeExample(lang: string, index: number): void {
  const entry = brandGuide.form.languages[lang]
  if (!entry) return
  entry.examples.splice(index, 1)
}

function clearFieldError(name: string): void {
  if (!Object.hasOwn(fieldErrors.value, name)) return
  const next = { ...fieldErrors.value }
  Reflect.deleteProperty(next, name)
  fieldErrors.value = next
}

/** The field names the form draws an error under; Django's errors on any other name go to a toast. */
const shownFieldNames = computed(() => new Set([
  'formOfAddress',
  'neverTranslate',
  ...servedLanguages.value.flatMap(code => ['about', 'tone', 'avoid', 'examples'].map(field => `languages.${code}.${field}`)),
]))

function applyFieldErrors(errors: readonly DescribedFieldError[], error: unknown): void {
  const unplaced = errors.filter(entry => !shownFieldNames.value.has(entry.name))
  if (unplaced.length > 0) {
    notify('builder:brand-guide-save', error, {
      title: t('saveFailed'),
      reason: unplaced.map(entry => entry.message).join(' '),
    })
  }
  const map: Record<string, string> = {}
  for (const entry of errors) {
    map[entry.name] = map[entry.name] ? `${map[entry.name]} ${entry.message}` : entry.message
  }
  fieldErrors.value = map
  // If another served language has an error and the current tab has none, switch to it so the error is visible.
  const currentPrefix = `languages.${activeLang.value}.`
  const currentHasError = Object.keys(map).some(key => key.startsWith(currentPrefix))
  if (!currentHasError) {
    const firstLangWithError = servedLanguages.value.find(code =>
      Object.keys(map).some(key => key.startsWith(`languages.${code}.`)),
    )
    if (firstLangWithError) activeLang.value = firstLangWithError
  }
}

async function save(): Promise<void> {
  if (disabled.value || !guide.value || !brandGuide.dirty) return
  fieldErrors.value = {}
  const languagesPayload: Record<string, BrandGuideLanguageRequest> = {}
  for (const [code, entry] of Object.entries(brandGuide.form.languages)) {
    languagesPayload[code] = {
      about: entry.about,
      tone: entry.tone,
      avoid: entry.avoid,
      examples: entry.examples.filter(example => example.trim() !== ''),
    }
  }
  const result = await brandGuide.save({
    formOfAddress: brandGuide.form.formOfAddress,
    neverTranslate: brandGuide.form.neverTranslate,
    languages: languagesPayload,
  })
  if (result.ok) {
    toast.add({ title: t('saved'), icon: 'i-lucide-check', color: 'success' })
    return
  }
  if (result.kind === 'conflict') return
  if (result.kind === 'validation') {
    applyFieldErrors(result.fieldErrors, result.error)
    return
  }
  notify('builder:brand-guide-save', result.error, { title: t('saveFailed') })
}

// Conflict modal
const conflict = computed(() => brandGuide.conflict)
const conflictWho = computed(() => conflict.value?.updatedBy?.name ?? t('conflict.someone'))
const reloadingConflict = ref(false)

async function loadTheirs(): Promise<void> {
  reloadingConflict.value = true
  try {
    await brandGuide.load({ replaceForm: true })
    fieldErrors.value = {}
  }
  finally {
    reloadingConflict.value = false
  }
}

// History preview & restore
const readingSnapshot = ref<number>()
const previewEntry = ref<BrandGuideHistoryEntry>()
const previewSnapshot = shallowRef<BrandGuide>()
const previewOpen = computed({
  get: () => previewSnapshot.value !== undefined,
  set: (value: boolean) => {
    if (!value) {
      previewSnapshot.value = undefined
      previewEntry.value = undefined
    }
  },
})

async function viewSnapshot(entry: BrandGuideHistoryEntry): Promise<void> {
  readingSnapshot.value = entry.id
  try {
    previewSnapshot.value = await brandGuide.readSnapshot(entry.id)
    previewEntry.value = entry
  }
  catch (error) {
    log.error({ action: 'builder:brand_guide_snapshot', id: entry.id, error })
    notify('builder:brand-guide-snapshot', error, { title: t('history.readFailed') })
  }
  finally {
    readingSnapshot.value = undefined
  }
}

const restoringEntry = ref<BrandGuideHistoryEntry>()
const restoreOpen = computed({
  get: () => restoringEntry.value !== undefined,
  set: (value: boolean) => {
    if (!value) restoringEntry.value = undefined
  },
})

async function confirmRestore(): Promise<void> {
  const entry = restoringEntry.value
  if (!entry) return
  const result = await brandGuide.restore(entry.id)
  if (result.ok) {
    fieldErrors.value = {}
    toast.add({ title: t('history.restored', { revision: entry.revision }), icon: 'i-lucide-undo-2', color: 'success' })
    restoringEntry.value = undefined
    previewSnapshot.value = undefined
    previewEntry.value = undefined
    return
  }
  if (result.kind === 'conflict') {
    restoringEntry.value = undefined
    previewSnapshot.value = undefined
    previewEntry.value = undefined
    return
  }
  notify('builder:brand-guide-restore', result.error, { title: t('history.restoreFailed') })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UEmpty
      v-if="brandGuide.status === 'loading' && !guide"
      loading
      variant="naked"
      :title="t('loading')"
    />
    <UEmpty
      v-else-if="brandGuide.status === 'error' && !guide"
      icon="i-lucide-cloud-off"
      variant="naked"
      :title="t('error.title')"
      :description="t('error.description')"
      :actions="[{ label: t('error.retry'), color: 'neutral', variant: 'outline', onClick: () => brandGuide.load() }]"
    />
    <template v-else-if="guide && limits">
      <UAlert
        v-if="disabled"
        icon="i-lucide-lock"
        color="neutral"
        variant="subtle"
        :title="t('readOnly.title')"
        :description="t('readOnly.description')"
      />

      <form
        class="flex flex-col gap-5"
        @submit.prevent="save"
      >
        <UFormField
          name="formOfAddress"
          :label="t('formOfAddress.label')"
          :description="t('formOfAddress.description')"
          :error="fieldErrors.formOfAddress"
        >
          <URadioGroup
            v-model="brandGuide.form.formOfAddress"
            :items="formOfAddressItems"
            variant="list"
            :disabled="disabled"
            @update:model-value="() => clearFieldError('formOfAddress')"
          />
        </UFormField>

        <UFormField
          name="neverTranslate"
          :label="t('neverTranslate.label')"
          :description="t('neverTranslate.description')"
          :hint="t('count', { count: brandGuide.form.neverTranslate.length, max: limits.maxNeverTranslate })"
          :error="fieldErrors.neverTranslate"
        >
          <UInputTags
            v-model="brandGuide.form.neverTranslate"
            :max="limits.maxNeverTranslate"
            :max-length="limits.maxNeverTranslateLength"
            add-on-paste
            :placeholder="t('neverTranslate.placeholder')"
            :disabled="disabled"
            class="w-full"
            @update:model-value="() => clearFieldError('neverTranslate')"
          />
        </UFormField>

        <section
          v-if="languageTabs.length > 0 && currentLanguage"
          class="flex flex-col gap-4"
          aria-labelledby="brand-voice-languages"
        >
          <h3
            id="brand-voice-languages"
            class="text-sm font-semibold text-highlighted"
          >
            {{ t('languages') }}
          </h3>
          <UTabs
            v-if="languageTabs.length > 1"
            v-model="activeLang"
            :items="languageTabs"
            :content="false"
            size="sm"
          />

          <UFormField
            :name="`languages.${activeLang}.about`"
            :label="t('fields.about.label')"
            :description="t('fields.about.description')"
            :hint="t('count', { count: currentLanguage.about.length, max: limits.maxAboutLength })"
            :error="fieldErrors[`languages.${activeLang}.about`]"
          >
            <UTextarea
              v-model="currentLanguage.about"
              :rows="3"
              autoresize
              :maxrows="6"
              :maxlength="limits.maxAboutLength"
              :disabled="disabled"
              class="w-full"
              @update:model-value="() => clearFieldError(`languages.${activeLang}.about`)"
            />
          </UFormField>

          <UFormField
            :name="`languages.${activeLang}.tone`"
            required
            :label="t('fields.tone.label')"
            :description="t('fields.tone.description')"
            :hint="t('count', { count: currentLanguage.tone.length, max: limits.maxToneLength })"
            :error="fieldErrors[`languages.${activeLang}.tone`]"
          >
            <UTextarea
              v-model="currentLanguage.tone"
              :rows="3"
              autoresize
              :maxrows="6"
              :maxlength="limits.maxToneLength"
              :disabled="disabled"
              class="w-full"
              @update:model-value="() => clearFieldError(`languages.${activeLang}.tone`)"
            />
          </UFormField>

          <UFormField
            :name="`languages.${activeLang}.avoid`"
            :label="t('fields.avoid.label')"
            :description="t('fields.avoid.description')"
            :hint="t('count', { count: currentLanguage.avoid.length, max: limits.maxAvoidLength })"
            :error="fieldErrors[`languages.${activeLang}.avoid`]"
          >
            <UTextarea
              v-model="currentLanguage.avoid"
              :rows="3"
              autoresize
              :maxrows="6"
              :maxlength="limits.maxAvoidLength"
              :disabled="disabled"
              class="w-full"
              @update:model-value="() => clearFieldError(`languages.${activeLang}.avoid`)"
            />
          </UFormField>

          <UFormField
            :name="`languages.${activeLang}.examples`"
            :label="t('fields.examples.label')"
            :description="t('fields.examples.description')"
            :hint="t('count', { count: currentLanguage.examples.length, max: limits.maxExamples })"
            :error="fieldErrors[`languages.${activeLang}.examples`]"
          >
            <div class="flex flex-col gap-2">
              <div
                v-for="(_example, index) in currentLanguage.examples"
                :key="index"
                class="flex items-center gap-1.5"
              >
                <UInput
                  v-model="currentLanguage.examples[index]"
                  data-testid="brand-guide-example-input"
                  :maxlength="limits.maxExampleLength"
                  :disabled="disabled"
                  :aria-label="t('fields.examples.item', { index: index + 1 })"
                  class="min-w-0 flex-1"
                  @update:model-value="() => clearFieldError(`languages.${activeLang}.examples`)"
                />
                <UButton
                  v-if="!disabled"
                  icon="i-lucide-trash-2"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  :aria-label="t('fields.examples.remove', { index: index + 1 })"
                  @click="() => removeExample(activeLang, index)"
                />
              </div>
              <UButton
                v-if="!disabled && currentLanguage.examples.length < limits.maxExamples"
                icon="i-lucide-plus"
                color="neutral"
                variant="outline"
                size="xs"
                class="self-start"
                :label="t('fields.examples.add')"
                @click="() => addExample(activeLang)"
              />
            </div>
          </UFormField>
        </section>

        <div class="flex items-center justify-end gap-2">
          <p
            v-if="brandGuide.dirty && !disabled"
            class="text-xs text-muted"
          >
            {{ t('unsaved') }}
          </p>
          <UButton
            type="submit"
            icon="i-lucide-save"
            :label="t('save')"
            :loading="brandGuide.saving"
            :disabled="disabled || !brandGuide.dirty"
          />
        </div>
      </form>

      <section
        class="flex flex-col gap-3 border-t border-default pt-4"
        aria-labelledby="brand-voice-history"
      >
        <h3
          id="brand-voice-history"
          class="text-sm font-semibold text-highlighted"
        >
          {{ t('history.title') }}
        </h3>

        <UEmpty
          v-if="brandGuide.historyStatus === 'loading'"
          loading
          variant="naked"
          :title="t('history.loading')"
        />
        <UEmpty
          v-else-if="brandGuide.historyStatus === 'error'"
          icon="i-lucide-cloud-off"
          variant="naked"
          :title="t('history.error.title')"
          :actions="[{ label: t('error.retry'), color: 'neutral', variant: 'outline', onClick: brandGuide.loadHistory }]"
        />
        <p
          v-else-if="brandGuide.historyEntries.length === 0"
          class="text-xs text-muted"
        >
          {{ t('history.empty') }}
        </p>
        <template v-else>
          <ul class="flex flex-col divide-y divide-default">
            <li
              v-for="entry in brandGuide.historyEntries"
              :key="entry.id"
              class="flex items-start justify-between gap-2 py-2.5"
            >
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium">
                  {{ t('history.revision', { revision: entry.revision }) }}
                </p>
                <p class="text-xs text-muted">
                  <NuxtTime
                    :datetime="entry.updatedAt"
                    :locale="locale"
                    date-style="medium"
                    time-style="short"
                  />
                  <template v-if="entry.updatedBy">
                    · {{ entry.updatedBy.name }}
                  </template>
                </p>
              </div>
              <div class="flex shrink-0 gap-1">
                <UTooltip :text="t('history.view')">
                  <UButton
                    icon="i-lucide-eye"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    :loading="readingSnapshot === entry.id"
                    :aria-label="t('history.viewOf', { revision: entry.revision })"
                    @click="() => viewSnapshot(entry)"
                  />
                </UTooltip>
                <UTooltip
                  v-if="!disabled"
                  :text="t('history.restore.action')"
                >
                  <UButton
                    icon="i-lucide-undo-2"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    :aria-label="t('history.restore.of', { revision: entry.revision })"
                    @click="() => { restoringEntry = entry }"
                  />
                </UTooltip>
              </div>
            </li>
          </ul>
          <UButton
            v-if="brandGuide.historyHasMore"
            color="neutral"
            variant="outline"
            size="xs"
            block
            :loading="brandGuide.historyLoadingMore"
            :label="t('history.more')"
            @click="brandGuide.moreHistory"
          />
        </template>
      </section>
    </template>

    <UModal
      :open="conflict !== undefined"
      :dismissible="false"
      :close="false"
      :title="t('conflict.title', { name: conflictWho })"
      :description="t('conflict.description')"
    >
      <template #body>
        <p
          v-if="conflict"
          class="text-sm text-toned"
        >
          {{ t('conflict.savedAt') }}
          <NuxtTime
            :datetime="conflict.updatedAt"
            :locale="locale"
            date-style="medium"
            time-style="short"
          />
        </p>
      </template>
      <template #footer>
        <div class="flex w-full flex-wrap justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            :label="t('cancel')"
            :disabled="reloadingConflict"
            @click="brandGuide.clearConflict"
          />
          <UButton
            :label="t('conflict.loadTheirs')"
            :loading="reloadingConflict"
            @click="loadTheirs"
          />
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="previewOpen"
      :title="previewEntry ? t('history.previewTitle', { revision: previewEntry.revision }) : ''"
    >
      <template #body>
        <div
          v-if="previewSnapshot"
          class="flex flex-col gap-4 text-sm"
        >
          <div>
            <p class="text-xs font-medium text-muted">
              {{ t('formOfAddress.label') }}
            </p>
            <p>{{ t(`formOfAddress.${previewSnapshot.formOfAddress}.label`) }}</p>
          </div>
          <div v-if="previewSnapshot.neverTranslate.length > 0">
            <p class="text-xs font-medium text-muted">
              {{ t('neverTranslate.label') }}
            </p>
            <div class="mt-1 flex flex-wrap gap-1">
              <UBadge
                v-for="term in previewSnapshot.neverTranslate"
                :key="term"
                color="neutral"
                variant="subtle"
                size="sm"
                :label="term"
              />
            </div>
          </div>
          <div
            v-for="(entry, code) in previewSnapshot.languages"
            :key="code"
            class="flex flex-col gap-2 border-t border-default pt-3"
          >
            <p class="font-semibold">
              {{ languageName(String(code)) }}
            </p>
            <div v-if="entry.about">
              <p class="text-xs font-medium text-muted">
                {{ t('fields.about.label') }}
              </p>
              <p class="whitespace-pre-line">
                {{ entry.about }}
              </p>
            </div>
            <div v-if="entry.tone">
              <p class="text-xs font-medium text-muted">
                {{ t('fields.tone.label') }}
              </p>
              <p class="whitespace-pre-line">
                {{ entry.tone }}
              </p>
            </div>
            <div v-if="entry.avoid">
              <p class="text-xs font-medium text-muted">
                {{ t('fields.avoid.label') }}
              </p>
              <p class="whitespace-pre-line">
                {{ entry.avoid }}
              </p>
            </div>
            <div v-if="entry.examples && entry.examples.length > 0">
              <p class="text-xs font-medium text-muted">
                {{ t('fields.examples.label') }}
              </p>
              <ul class="list-disc ps-5">
                <li
                  v-for="(example, idx) in entry.examples"
                  :key="idx"
                >
                  {{ example }}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            :label="t('close')"
            @click="() => { previewOpen = false }"
          />
          <UButton
            v-if="!disabled && previewEntry"
            icon="i-lucide-undo-2"
            :label="t('history.restore.action')"
            @click="() => { restoringEntry = previewEntry }"
          />
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="restoreOpen"
      :title="restoringEntry ? t('history.restore.title', { revision: restoringEntry.revision }) : ''"
      :description="t('history.restore.description')"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            :label="t('cancel')"
            :disabled="brandGuide.saving"
            @click="() => { restoreOpen = false }"
          />
          <UButton
            icon="i-lucide-undo-2"
            :loading="brandGuide.saving"
            :label="t('history.restore.confirm')"
            @click="confirmRestore"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<i18n lang="yaml">
el:
  loading: Φόρτωση της φωνής της επωνυμίας…
  error:
    title: Η φωνή της επωνυμίας δεν φορτώθηκε
    description: Δεν ήταν δυνατή η σύνδεση με το κατάστημα.
    retry: Δοκιμάστε ξανά
  readOnly:
    title: Μόνο για ανάγνωση
    description: Μόνο οι διαχειριστές και ο ιδιοκτήτης του καταστήματος μπορούν να αλλάξουν τη φωνή της επωνυμίας.
  count: "{count}/{max}"
  formOfAddress:
    label: Προσφώνηση
    description: Πώς απευθύνονται στους πελάτες τα ελληνικά κείμενα που γράφει η τεχνητή νοημοσύνη.
    formal:
      label: Πληθυντικός (εσείς)
      description: Ευγενικός και επαγγελματικός τόνος.
    informal:
      label: Ενικός (εσύ)
      description: Πιο άμεσος και φιλικός τόνος.
  neverTranslate:
    label: Όροι που δεν μεταφράζονται
    description: Επωνυμίες, σειρές προϊόντων ή εκφράσεις που μένουν αυτούσιες σε κάθε γλώσσα.
    placeholder: Προσθέστε έναν όρο και πατήστε Enter…
  languages: Οδηγίες ανά γλώσσα
  fields:
    about:
      label: Σχετικά με το κατάστημα
      description: Τι προσφέρει το κατάστημα και σε ποιον απευθύνεται.
    tone:
      label: Ύφος γραφής
      description: Πώς θέλετε να ακούγονται τα κείμενά σας.
    avoid:
      label: Τι να αποφεύγεται
      description: Λέξεις, υπερβολές ή εκφράσεις που δεν ταιριάζουν στο κατάστημα.
    examples:
      label: Παραδείγματα κειμένων
      description: Σύντομες φράσεις που δείχνουν τη φωνή του καταστήματος.
      item: "Παράδειγμα {index}"
      remove: "Αφαίρεση παραδείγματος {index}"
      add: Προσθήκη παραδείγματος
  save: Αποθήκευση
  unsaved: Μη αποθηκευμένες αλλαγές
  saved: Η φωνή της επωνυμίας αποθηκεύτηκε
  saveFailed: Η αποθήκευση απέτυχε
  cancel: Άκυρο
  close: Κλείσιμο
  conflict:
    someone: Κάποιος άλλος
    title: "Αποθηκεύτηκε στο μεταξύ από: {name}"
    description: Οι αλλαγές σας δεν αποθηκεύτηκαν επειδή η φωνή της επωνυμίας άλλαξε όσο την επεξεργαζόσασταν.
    savedAt: "Αποθηκεύτηκε:"
    loadTheirs: Φόρτωσε την αποθηκευμένη
  history:
    title: Ιστορικό αλλαγών
    loading: Φόρτωση ιστορικού…
    empty: Δεν υπάρχουν αποθηκευμένες εκδόσεις ακόμη.
    error:
      title: Το ιστορικό δεν φορτώθηκε
    revision: "Έκδοση {revision}"
    view: Προβολή
    viewOf: "Προβολή έκδοσης {revision}"
    previewTitle: "Έκδοση {revision}"
    readFailed: Η έκδοση δεν άνοιξε
    more: Παλαιότερες εκδόσεις
    restored: "Επαναφέρθηκε η έκδοση {revision}"
    restoreFailed: Η επαναφορά απέτυχε
    restore:
      action: Επαναφορά
      of: "Επαναφορά έκδοσης {revision}"
      title: "Επαναφορά έκδοσης {revision}"
      description: Δημιουργείται νέα έκδοση με το περιεχόμενο αυτής της παλαιότερης έκδοσης.
      confirm: Επαναφορά
en:
  loading: Loading brand voice…
  error:
    title: Brand voice didn't load
    description: The store couldn't be reached.
    retry: Try again
  readOnly:
    title: Read-only
    description: Only store admins and the owner can change the brand voice.
  count: "{count}/{max}"
  formOfAddress:
    label: Form of address
    description: How the Greek copy the AI writes addresses your customers.
    formal:
      label: Formal (εσείς)
      description: Polite and professional tone.
    informal:
      label: Informal (εσύ)
      description: Direct and friendly tone.
  neverTranslate:
    label: Never translate
    description: Brand names, product lines or terms kept verbatim across every language.
    placeholder: Add a term and press Enter…
  languages: Rules by language
  fields:
    about:
      label: About the store
      description: What the store offers and who it speaks to.
    tone:
      label: Tone of voice
      description: How you want your copy to sound.
    avoid:
      label: What to avoid
      description: Words, hype or phrasing that don't fit the store.
    examples:
      label: Copy examples
      description: Short phrases that show the store's voice.
      item: "Example {index}"
      remove: "Remove example {index}"
      add: Add example
  save: Save
  unsaved: Unsaved changes
  saved: Brand voice saved
  saveFailed: Saving failed
  cancel: Cancel
  close: Close
  conflict:
    someone: Someone else
    title: "{name} saved brand voice in the meantime"
    description: Your changes weren't saved because the brand voice was updated while you were editing.
    savedAt: "Saved:"
    loadTheirs: Load the saved one
  history:
    title: History
    loading: Loading history…
    empty: No saved revisions yet.
    error:
      title: History didn't load
    revision: "Revision {revision}"
    view: View
    viewOf: "View revision {revision}"
    previewTitle: "Revision {revision}"
    readFailed: The revision didn't open
    more: Older revisions
    restored: "Restored revision {revision}"
    restoreFailed: Restoring failed
    restore:
      action: Restore
      of: "Restore revision {revision}"
      title: "Restore revision {revision}"
      description: Saves a new revision with the contents of this earlier revision.
      confirm: Restore
</i18n>
