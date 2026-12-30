<script lang="ts" setup>
import type { FormError, FormSubmitEvent } from '@nuxt/ui'

/**
 * Makes one of the store's own pages from the page switcher: its title for
 * search engines and its address, `/<address>`. The address is checked as
 * the storefront serves it (`isCustomPageSlug`: lowercase Latin letters,
 * digits and hyphens, no address a store page, a language or a service
 * already answers) and against the store's pages; Django checks it again
 * and keeps the store's page limit.
 *
 * The page starts empty or from one of the ready designs
 * (`builderPageDesigns`), drawn as a schematic of its sections and, when
 * asked for, as the store itself would draw it, in the editor's own canvas.
 * Or the assistant plans it from a design the person gives
 * (`useBuilderReference`), while the store can use it: the empty page is made
 * and opened, and the assistant's panel reads the design for it and shows the
 * plan. Reading it again is the panel's, so no second page is ever made.
 * However it starts, it goes live when it is published.
 */
const { t } = useStoreI18n('components/Builder/NewPage')
const store = useBuilderEditorStore()
const assistant = useBuilderAssistantStore()
const tenantStore = useTenantStore()
const { openDocument } = useBuilderEditorView()
const { pageDesignLabel, pageDesignDescription, windowLabel, designAsk, documentLabel } = useBuilderLabels()
// On a phone the dialog takes the whole screen, as the library's: a centred one taller than the screen clips its own title.
const { isMobile } = useDevice()
const { notify } = useApiError()

/** Opened from the bar's menu, as on a phone: it draws no button of its own. */
const { inMenu } = defineProps<{ inMenu?: boolean }>()
const open = defineModel<boolean>('open', { default: false })
const creating = ref(false)
/** Whether the store was asked to make the page: from here on the dialog stays until it answers. */
const making = ref(false)
/** No design: the page starts empty. */
const EMPTY = 'empty'
/** From pictures or an HTML file, by the assistant. */
const REFERENCE = 'reference'
const state = reactive({ title: '', address: '', design: EMPTY })

const reference = useBuilderReference()
const fromReference = computed(() => state.design === REFERENCE)
const form = useTemplateRef<{ setErrors: (errors: FormError[], name?: string) => void }>('form')
// What the form asked for is there.
watch(reference.empty, (empty) => {
  if (!empty) form.value?.setErrors([], 'design')
})
// The month's budget can run out while the dialog is open.
watch(() => assistant.readsDesigns, (reads) => {
  if (!reads && fromReference.value) state.design = EMPTY
})

const starts = computed<{ value: string, label: string, description: string, sections: string[], icon?: string }[]>(() => [
  { value: EMPTY, label: t('start.empty.label'), description: t('start.empty.description'), sections: [] },
  ...[...builderPageDesigns].map(([name, design]) =>
    ({ value: name, label: pageDesignLabel(name), description: pageDesignDescription(name), sections: builderDesignSections(design) })),
  // Last, so that what it asks for stands right under it.
  ...(assistant.readsDesigns ? [{ value: REFERENCE, label: t('start.reference.label'), description: t('start.reference.description'), sections: [], icon: 'i-lucide-images' }] : []),
])

/** The page the chosen design makes in this store; none for an empty one. */
const start = computed(() => {
  const design = builderPageDesigns.get(state.design)
  return design && builderPageFromDesign(design, {
    blocks: builderEditorBlocks,
    featureOn: feature => storeFeatureOn(tenantStore.config, feature),
    locales: tenantStore.availableLocales,
    newId: () => crypto.randomUUID(),
  })
})

/** The design as the store draws it: in place of the home page, since the new one has no address yet. */
const previewOpen = ref(false)
const preview = computed(() => start.value && { key: BUILDER_EDITOR_HOME_DOCUMENT, copy: start.value, name: pageDesignLabel(state.design) })
const PREVIEW_UI = { body: 'min-h-0 overflow-hidden p-0 sm:p-0' }

/** Cards, two in a row where there is room, each its schematic beside its words. */
const STARTS_UI = {
  fieldset: 'grid grid-cols-1 gap-3 sm:grid-cols-2',
  item: 'p-3',
  wrapper: 'grid grid-cols-[auto_1fr] grid-rows-[auto_1fr] gap-x-3',
  label: 'contents',
  description: 'col-start-2',
}

/** The longest title the page's settings take (`seoTitle`). */
const titleMax = computed(() => builderPageSettingFields(builderDocumentKey('page', 'new')).find(field => field.key === 'seoTitle')?.maxLength)

function validate(values: Partial<typeof state>): FormError[] {
  const errors: FormError[] = []
  if (!values.title?.trim()) errors.push({ name: 'title', message: t('errors.titleRequired') })
  const address = values.address ?? ''
  if (!address) errors.push({ name: 'address', message: t('errors.addressRequired') })
  else if (!/^[a-z0-9-]+$/.test(address) || !BUILDER_DOCUMENT_KEY_PATTERN.test(builderDocumentKey('page', address))) {
    errors.push({ name: 'address', message: t(address.startsWith('-') ? 'errors.addressStart' : 'errors.addressFormat') })
  }
  else if (!isCustomPageSlug(address)) errors.push({ name: 'address', message: t('errors.addressReserved') })
  else if (store.documents.some(document => document.key === builderDocumentKey('page', address))) errors.push({ name: 'address', message: t('errors.addressTaken') })
  if (fromReference.value && reference.empty.value) errors.push({ name: 'design', message: t('errors.referenceRequired') })
  return errors
}

/** Whether the dialog leaves the person in the assistant, which reads their design, and not on the button that opened it. */
let toAssistant = false
function onCloseAutoFocus(event: Event): void {
  if (!toAssistant) return
  toAssistant = false
  event.preventDefault()
  assistant.show()
}
// However the dialog closes while the pictures are drawn, it ends there.
watch(open, (opened) => {
  if (opened) toAssistant = false
  else reference.stop()
})

async function create(event: FormSubmitEvent<typeof state>): Promise<void> {
  creating.value = true
  // What the person pressed "Create" on: the choice can fall back to an empty page while the pictures are drawn.
  const chosen = { fromReference: fromReference.value, start: start.value }
  try {
    // Drawn before the page is made: a picture that cannot be sent leaves the form as it is, with why.
    const design = chosen.fromReference ? await reference.prepare() : undefined
    if (chosen.fromReference && !(design && open.value)) return
    making.value = true
    const key = await store.createPage(event.data.address, event.data.title.trim(), chosen.start)
    if (design) {
      // From here the design is the assistant's, read now or not: a new conversation has no turn that keeps it from taking one.
      assistant.reset()
      void assistant.readDesign(key, design, designAsk('read'))
      assistant.open = true
      toAssistant = true
    }
    open.value = false
    state.title = ''
    state.address = ''
    state.design = EMPTY
    reference.clear()
    await openDocument(key)
  }
  catch (error) {
    notify('builder:create_page', error, { title: t('failed'), reason: builderRefusalOf(error) })
  }
  finally {
    creating.value = false
    making.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="windowLabel('newPage')"
    :description="t('description')"
    :fullscreen="isMobile"
    :content="{ onCloseAutoFocus }"
    :dismissible="!making"
    :close="{ disabled: making }"
    :ui="{ content: 'sm:max-w-3xl', footer: 'flex-wrap' }"
  >
    <template
      v-if="!inMenu"
      #default
    >
      <UTooltip :text="windowLabel('newPage')">
        <UButton
          icon="i-lucide-file-plus"
          color="neutral"
          variant="ghost"
          class="shrink-0"
          :aria-label="windowLabel('newPage')"
        />
      </UTooltip>
    </template>

    <template #body>
      <UForm
        id="builder-new-page"
        ref="form"
        :state="state"
        :validate="validate"
        class="flex flex-col gap-4"
        @submit="create"
      >
        <UFormField
          name="title"
          :label="t('fields.title')"
          :help="t('fields.titleHelp')"
          required
        >
          <UInput
            v-model="state.title"
            :maxlength="titleMax"
            autofocus
          />
        </UFormField>
        <UFormField
          name="address"
          :label="t('fields.address')"
          :help="t('fields.addressHelp')"
          required
        >
          <UInput
            v-model="state.address"
            :maxlength="64"
            autocapitalize="off"
            spellcheck="false"
            :ui="{ base: 'ps-6', leading: 'pointer-events-none text-muted' }"
          >
            <template #leading>
              /
            </template>
          </UInput>
        </UFormField>
        <UFormField
          name="design"
          :label="t('start.label')"
          :help="fromReference ? undefined : t('start.help')"
        >
          <URadioGroup
            v-model="state.design"
            :items="starts"
            variant="card"
            :aria-label="t('start.label')"
            :ui="STARTS_UI"
          >
            <template #label="{ item }">
              <span
                class="
                  relative row-span-2 block w-16 self-start overflow-hidden
                  rounded-sm bg-muted ring ring-default
                "
              ><BuilderSchematic :type="item.sections" /><UIcon
                v-if="item.icon"
                :name="item.icon"
                class="absolute inset-0 m-auto size-6 text-muted"
              /></span>
              <span>{{ item.label }}</span>
            </template>
          </URadioGroup>
        </UFormField>
        <BuilderReferenceField
          v-if="fromReference"
          :reference="reference"
          :disabled="creating"
        />
        <UButton
          v-if="preview"
          icon="i-lucide-eye"
          color="neutral"
          variant="outline"
          class="self-start"
          :label="t('preview.open')"
          @click="() => { previewOpen = true }"
        />
      </UForm>
      <UModal
        v-if="preview"
        v-model:open="previewOpen"
        fullscreen
        :title="pageDesignLabel(state.design)"
        :description="t('preview.description')"
        :ui="PREVIEW_UI"
      >
        <template #body>
          <BuilderCanvas
            :document-key="BUILDER_EDITOR_HOME_DOCUMENT"
            :preview="preview"
          />
        </template>
        <template #footer>
          <UButton
            :label="t('preview.close')"
            color="neutral"
            variant="outline"
            @click="() => { previewOpen = false }"
          />
        </template>
      </UModal>
    </template>

    <template #footer="{ close }">
      <!-- In the footer, so that it is on the screen beside the button however far the form is scrolled. -->
      <UAlert
        v-if="fromReference && assistant.unfinished"
        icon="i-lucide-triangle-alert"
        color="warning"
        variant="subtle"
        class="w-full"
        :title="t('unfinished.title', { page: documentLabel(assistant.unfinished) })"
        :description="t('unfinished.description')"
      />
      <UButton
        :label="t('cancel')"
        color="neutral"
        variant="ghost"
        :disabled="making"
        @click="close"
      />
      <UButton
        type="submit"
        form="builder-new-page"
        :label="t('create')"
        :loading="creating"
      />
    </template>
  </UModal>
</template>

<i18n lang="yaml">
el:
  description: Εμφανίζεται στο κατάστημα όταν τη δημοσιεύσετε.
  fields:
    title: Τίτλος
    titleHelp: Ο τίτλος της σελίδας για τις μηχανές αναζήτησης. Αλλάζει από τις ρυθμίσεις της σελίδας.
    address: Διεύθυνση
    addressHelp: Πεζά λατινικά γράμματα, αριθμοί και παύλες, π.χ. kalokairines-prosfores.
  errors:
    titleRequired: Γράψτε έναν τίτλο.
    addressRequired: Γράψτε μια διεύθυνση.
    addressFormat: Μόνο πεζά λατινικά γράμματα, αριθμοί και παύλες, έως 64 χαρακτήρες.
    addressStart: Η διεύθυνση ξεκινά με γράμμα ή αριθμό, όχι με παύλα.
    addressReserved: Αυτή τη διεύθυνση τη χρησιμοποιεί ήδη το κατάστημα. Διαλέξτε άλλη.
    addressTaken: Υπάρχει ήδη σελίδα με αυτή τη διεύθυνση.
    referenceRequired: Προσθέστε από κάτω μια εικόνα ή ένα αρχείο HTML.
  start:
    label: Ξεκινήστε από
    help: Τα κείμενα ενός σχεδίου είναι οδηγίες προς εσάς. Αλλάξτε τα πριν δημοσιεύσετε.
    empty:
      label: Κενή σελίδα
      description: Προσθέτετε μόνοι σας κάθε ενότητα.
    reference:
      label: Εικόνα ή αρχείο HTML
      description: Ο βοηθός AI διαβάζει το σχέδιό σας και προτείνει τις ενότητες. Τίποτα δεν φτιάχνεται πριν το εγκρίνετε.
  preview:
    open: Δείτε το στο κατάστημά σας
    description: Στα δικά σας χρώματα, με δικά μας κείμενα. Δεν έχει δημιουργηθεί ακόμη τίποτα.
    close: Πίσω στη νέα σελίδα
  unfinished:
    title: "Ο βοηθός δεν έχει τελειώσει με τη σελίδα: {page}"
    description: Αν δημιουργήσετε τη νέα σελίδα από σχέδιο, χάνονται το πλάνο και οι αλλαγές που δεν έχετε κρατήσει εκεί.
  failed: Η σελίδα δεν δημιουργήθηκε
  cancel: Ακύρωση
  create: Δημιουργία
en:
  description: It shows on the store once you publish it.
  fields:
    title: Title
    titleHelp: The page's title for search engines. You can change it in the page's settings.
    address: Address
    addressHelp: Lowercase Latin letters, digits and hyphens, e.g. summer-sale.
  errors:
    titleRequired: Write a title.
    addressRequired: Write an address.
    addressFormat: Only lowercase Latin letters, digits and hyphens, up to 64 characters.
    addressStart: The address starts with a letter or a digit, not a hyphen.
    addressReserved: The store already uses this address. Choose another one.
    addressTaken: There is already a page at this address.
    referenceRequired: Add a picture or an HTML file below.
  start:
    label: Start from
    help: A design's texts are notes to you. Change them before you publish.
    empty:
      label: An empty page
      description: You add every section yourself.
    reference:
      label: A picture or an HTML file
      description: The AI assistant reads your design and proposes the sections. Nothing is built before you approve it.
  preview:
    open: See it in your store
    description: In your own colours, with our texts. Nothing has been created yet.
    close: Back to the new page
  unfinished:
    title: "The assistant is not finished with {page}"
    description: If you create the new page from a design, the plan and the changes you have not kept there are lost.
  failed: The page was not created
  cancel: Cancel
  create: Create
</i18n>
