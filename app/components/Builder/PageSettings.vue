<script lang="ts" setup>
import { DEFAULT_LOCALE } from '~~/i18n/locales'

/**
 * The open page's own settings, edited in the settings pane: its title,
 * description and keywords for search engines, and its main heading where
 * its body draws the store's name in its place (`builderPageSettingFields`);
 * whether its trail stands at its top;
 * the way back to the standard page, and the deletion of a page the store made
 * (`builderPageSettingsHold`).
 * Each is written per language like a translatable setting of a section:
 * the draft's in the default language, a translation in another, which
 * falls back to the draft's. Every change goes through the editor store, so
 * it is undone, saved and checked like any other.
 */
const { t } = useStoreI18n('components/Builder/PageSettings')
const { documentLabel, documentSettingLabel, documentSettingHelp } = useBuilderLabels()
const store = useBuilderEditorStore()
const tenantStore = useTenantStore()
const autosave = useBuilderAutosaveStore()
const { documentKey, locale, openDocument } = useBuilderEditorView()
const { notify } = useApiError()

const document = computed(() => documentKey.value ? store.opened[documentKey.value] : undefined)
const fields = computed(() => documentKey.value ? builderPageSettingFields(documentKey.value) : [])
/** The language written to, when it is not the draft's. */
const translating = computed(() => locale.value === DEFAULT_LOCALE ? undefined : locale.value)

/** A setting's text in the language being edited, and the draft's it falls back to. */
const valueOf = (key: string): string => document.value ? builderPageSettingValue(document.value.copy, key, translating.value) : ''
const fallbackOf = (key: string): string | undefined =>
  translating.value && document.value ? builderPageSettingValue(document.value.copy, key) || undefined : undefined

/** What is wrong with a setting: too long here, or refused by the last save (`/settings/<key>`, or its translation). */
const errors = computed(() => {
  const byKey = new Map<string, string>()
  for (const field of fields.value) {
    if (field.maxLength !== undefined && valueOf(field.key).length > field.maxLength) byKey.set(field.key, t('tooLong'))
  }
  const key = documentKey.value
  for (const problem of key ? autosave.saves[key]?.problems ?? [] : []) {
    const setting = builderProblemPageSetting(problem.path, translating.value)
    if (setting && !byKey.has(setting)) byKey.set(setting, problem.message)
  }
  return byKey
})

/** What there is to show, which the outline's button goes by too. */
const holds = computed(() => builderPageSettingsHold(documentKey.value, store.canEdit, tenantStore.schemaName))
/** Whether the page's trail is left out of its top, which is no text of a language. */
const trailHidden = computed(() => document.value?.copy.draft.settings?.hideTrail === true)
function hideTrail(hidden: boolean): void {
  if (documentKey.value && document.value) store.change(documentKey.value, setBuilderPageTrail(document.value.copy, hidden))
}
/** Only a page the store made can be deleted, by who may edit; a page type or a group cannot. */
const deletable = computed(() => holds.value.deletion && document.value !== undefined)
const confirming = ref(false)
const deleting = ref(false)

/**
 * Deletes the open page, then opens the home page in its place. Pending saves
 * go first, so the revision sent is the one Django holds; a save Django
 * refused does not stop the delete, which does not need the unsaved change.
 * A page someone saved since is a 409 handed to the conflict dialog.
 */
async function remove(): Promise<void> {
  const key = documentKey.value
  if (!key) return
  deleting.value = true
  try {
    await autosave.settle([key])
    await store.deletePage(key)
    confirming.value = false
    await openDocument(BUILDER_EDITOR_HOME_DOCUMENT, { replace: true })
  }
  catch (error) {
    const body = apiErrorBodyOf(error)
    if (body?.code === 'revision_conflict' && autosave.reportConflict(key, body)) {
      confirming.value = false
      return
    }
    const linking = builderLinkingDocuments(error)
    const reason = linking ? t('delete.inUse', { documents: linking.map(documentLabel).join(', ') }) : builderRefusalOf(error)
    notify('builder:delete_page', error, { title: t('delete.failed'), reason })
  }
  finally {
    deleting.value = false
  }
}

/** The page as a store that never built it has it, for a page with a working part of its own (`builderStandardPage`). */
const standard = computed(() => holds.value.standard ? builderStandardPage(documentKey.value, builderEditorBlocks, tenantStore.schemaName) : undefined)
const isStandard = computed(() => Boolean(standard.value && document.value && sameWorkingCopy(standard.value, document.value.copy)))
const startingAgain = ref(false)

/** Puts the standard page in the draft: a change like any other, so undo brings back what was there. */
function startAgain(): void {
  if (documentKey.value && standard.value) store.change(documentKey.value, standard.value)
  startedAgain = true
  startingAgain.value = false
}

/** Whether the dialog closes because the page was started again: its button is then off and cannot take the focus back, so the line under it, which says where the page stands, does. */
const startAgainState = useTemplateRef<HTMLElement>('startAgainState')
let startedAgain = false
function onStartAgainClosed(event: Event): void {
  if (!startedAgain) return
  startedAgain = false
  event.preventDefault()
  startAgainState.value?.focus()
}

function update(key: string, value: string): void {
  const current = document.value
  if (!current || !documentKey.value) return
  store.change(documentKey.value, setBuilderPageSetting(current.copy, key, value, translating.value), {
    coalesce: `${locale.value}/${BUILDER_DOCUMENT_NODE_ID}/${key}`,
  })
}
</script>

<template>
  <form
    v-if="document && fields.length"
    class="flex flex-col gap-4"
    novalidate
    @submit.prevent
  >
    <UFormField
      v-for="field in fields"
      :key="field.key"
      :label="documentSettingLabel(field.key)"
      :help="documentSettingHelp(field.key)"
      :error="errors.get(field.key)"
      :name="field.key"
    >
      <template
        v-if="field.maxLength !== undefined"
        #hint
      >
        <span class="text-xs text-muted tabular-nums">{{ valueOf(field.key).length }}/{{ field.maxLength }}</span>
      </template>
      <UTextarea
        v-if="field.maxLength !== undefined && field.maxLength >= BUILDER_TEXTAREA_MIN_LENGTH"
        :model-value="valueOf(field.key)"
        :placeholder="fallbackOf(field.key)"
        :maxlength="field.maxLength"
        :disabled="!store.canEdit"
        autoresize
        :rows="3"
        class="w-full"
        @update:model-value="(value: string) => update(field.key, value)"
      />
      <UInput
        v-else
        :model-value="valueOf(field.key)"
        :placeholder="fallbackOf(field.key)"
        :maxlength="field.maxLength"
        :disabled="!store.canEdit"
        class="w-full"
        @update:model-value="(value: string) => update(field.key, value)"
      />
    </UFormField>
  </form>
  <p
    v-else-if="!standard && !holds.trail"
    class="text-sm text-muted"
  >
    {{ t('none') }}
  </p>
  <UFormField
    v-if="document && holds.trail"
    name="hideTrail"
    :label="documentSettingLabel('hideTrail')"
    :help="documentSettingHelp('hideTrail')"
    :class="holds.texts && 'mt-4'"
  >
    <USwitch
      :model-value="trailHidden"
      :disabled="!store.canEdit"
      @update:model-value="hideTrail"
    />
  </UFormField>
  <div
    v-if="standard"
    class="flex flex-col gap-2"
    :class="(holds.texts || holds.trail) && 'mt-6 border-t border-default pt-4'"
  >
    <UModal
      v-model:open="startingAgain"
      :title="t('startAgain.title')"
      :description="holds.texts ? t('startAgain.description') : t('startAgain.descriptionWithoutTexts')"
      :content="{ onCloseAutoFocus: onStartAgainClosed }"
    >
      <UButton
        icon="i-lucide-rotate-ccw"
        :label="t('startAgain.action')"
        color="neutral"
        variant="outline"
        class="self-start"
        :disabled="isStandard"
      />
      <template #footer="{ close }">
        <UButton
          :label="t('startAgain.cancel')"
          color="neutral"
          variant="ghost"
          @click="close"
        />
        <UButton
          :label="t('startAgain.confirm')"
          @click="startAgain"
        />
      </template>
    </UModal>
    <p
      ref="startAgainState"
      tabindex="-1"
      class="text-xs text-muted"
    >
      {{ isStandard ? t('startAgain.already') : t('startAgain.help') }}
    </p>
  </div>
  <div
    v-if="deletable"
    class="mt-6 flex flex-col gap-2 border-t border-default pt-4"
  >
    <UModal
      v-model:open="confirming"
      :title="t('delete.title')"
      :description="t('delete.description')"
    >
      <UButton
        icon="i-lucide-trash-2"
        :label="t('delete.action')"
        color="error"
        variant="soft"
        class="self-start"
      />
      <template #footer="{ close }">
        <UButton
          :label="t('delete.cancel')"
          color="neutral"
          variant="ghost"
          @click="close"
        />
        <UButton
          :label="t('delete.confirm')"
          color="error"
          :loading="deleting"
          @click="remove"
        />
      </template>
    </UModal>
  </div>
</template>

<i18n lang="yaml">
el:
  tooLong: Είναι πολύ μεγάλο.
  none: Αυτό το έγγραφο δεν έχει δικές του ρυθμίσεις σελίδας.
  startAgain:
    action: Ξεκινήστε από την αρχική μορφή
    title: Να ξεκινήσετε ξανά από την αρχική μορφή της σελίδας;
    description: Φεύγουν από το πρόχειρο οι ενότητες που βάλατε, οι μεταφράσεις τους και τα κείμενα για την αναζήτηση. Οι πελάτες δεν βλέπουν αλλαγή μέχρι να δημοσιεύσετε, και η αναίρεση τα επαναφέρει.
    descriptionWithoutTexts: Φεύγουν από το πρόχειρο οι ενότητες που βάλατε και οι μεταφράσεις τους. Οι πελάτες δεν βλέπουν αλλαγή μέχρι να δημοσιεύσετε, και η αναίρεση τα επαναφέρει.
    help: Επαναφέρει τη σελίδα όπως τη δίνει το σχέδιο του καταστήματος.
    already: Η σελίδα είναι ήδη στην αρχική της μορφή.
    cancel: Ακύρωση
    confirm: Ξεκινήστε ξανά
  delete:
    action: Διαγραφή σελίδας
    title: Διαγραφή αυτής της σελίδας;
    description: Αν είναι δημοσιευμένη, φεύγει από το κατάστημα αμέσως. Δεν διαγράφεται αν άλλη σελίδα ή κάποιο μενού έχει σύνδεσμο προς αυτή.
    cancel: Ακύρωση
    confirm: Διαγραφή
    failed: Η σελίδα δεν διαγράφηκε
    inUse: "Σε αυτή τη σελίδα οδηγούν: {documents}. Αφαιρέστε πρώτα αυτούς τους συνδέσμους."
en:
  tooLong: It's too long.
  none: This document has no page settings of its own.
  startAgain:
    action: Start again from the standard page
    title: Start again from the store's standard page?
    description: The sections you added, their translations and the texts for search engines leave the draft. Shoppers see no change until you publish, and undo brings everything back.
    descriptionWithoutTexts: The sections you added and their translations leave the draft. Shoppers see no change until you publish, and undo brings everything back.
    help: Puts the page back as the store's design has it.
    already: The page is the standard one already.
    cancel: Cancel
    confirm: Start again
  delete:
    action: Delete page
    title: Delete this page?
    description: If it is published, it leaves the store at once. It is not deleted while another page or a menu links to it.
    cancel: Cancel
    confirm: Delete
    failed: The page was not deleted
    inUse: "These link to this page: {documents}. Remove those links first."
</i18n>
