<script lang="ts" setup>
import type { FormError, FormSubmitEvent } from '@nuxt/ui'

/**
 * Makes one of the store's own pages from the page switcher: its title for
 * search engines and its address, `/<address>`. The address is checked as
 * the storefront serves it (`isCustomPageSlug`: lowercase Latin letters,
 * digits and hyphens, no address a store page, a language or a service
 * already answers) and against the store's pages; Django checks it again
 * and keeps the store's page limit. The new page opens empty, and goes live
 * when it is published.
 */
const { t } = useStoreI18n('components/Builder/NewPage')
const store = useBuilderEditorStore()
const { openDocument } = useBuilderEditorView()
const { notify } = useApiError()

const open = ref(false)
const creating = ref(false)
const state = reactive({ title: '', address: '' })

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
  return errors
}

async function create(event: FormSubmitEvent<typeof state>): Promise<void> {
  creating.value = true
  try {
    const key = await store.createPage(event.data.address, event.data.title.trim())
    open.value = false
    state.title = ''
    state.address = ''
    await openDocument(key)
  }
  catch (error) {
    notify('builder:create_page', error, { title: t('failed'), reason: builderRefusalOf(error) })
  }
  finally {
    creating.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('title')"
    :description="t('description')"
  >
    <UTooltip :text="t('title')">
      <UButton
        icon="i-lucide-file-plus"
        color="neutral"
        variant="ghost"
        :aria-label="t('title')"
      />
    </UTooltip>

    <template #body>
      <UForm
        id="builder-new-page"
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
      </UForm>
    </template>

    <template #footer="{ close }">
      <UButton
        :label="t('cancel')"
        color="neutral"
        variant="ghost"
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
  title: Νέα σελίδα
  description: Η σελίδα ξεκινά κενή. Εμφανίζεται στο κατάστημα όταν τη δημοσιεύσετε.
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
  failed: Η σελίδα δεν δημιουργήθηκε
  cancel: Ακύρωση
  create: Δημιουργία
en:
  title: New page
  description: The page starts empty. It shows on the store once you publish it.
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
  failed: The page was not created
  cancel: Cancel
  create: Create
</i18n>
