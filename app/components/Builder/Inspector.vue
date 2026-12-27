<script lang="ts" setup>
import { DEFAULT_LOCALE } from '~~/i18n/locales'

const { t } = useStoreI18n('components/Builder/Inspector')
const { groupLabel, featureLabel, problemText } = useBuilderLabels()
const { selection, remove } = useBuilderSelection()
const store = useBuilderEditorStore()
const tenantStore = useTenantStore()
const assistant = useBuilderAssistantStore()
const autosave = useBuilderAutosaveStore()
const publish = useBuilderPublishProblems()

/**
 * The store feature the selected node needs when the store has it off: the
 * storefront skips the node at render so it stays hidden on the store until
 * the feature is turned on, and the inspector says so on the node, with the
 * way out.
 */
const disabledFeature = computed(() => {
  const current = selection.value
  if (!current) return undefined
  const document = store.opened[current.documentKey]
  const node = document ? findBuilderNode(document.copy.draft, current.nodeId) : undefined
  const feature = node ? builderEditorBlocks.get(builderBlockType(node))?.feature : undefined
  return feature && !storeFeatureOn(tenantStore.config, feature) ? feature : undefined
})

// Where this staff member turns that feature on: the store admin's page for
// it, for a role that may change settings, asked once one is off (`enabled`
// only holds a request back, so the feature changing is what asks).
const { data: features } = useLazyApi('/api/builder/features', {
  enabled: computed(() => disabledFeature.value !== undefined && store.canEdit),
  watch: [disabledFeature],
})
const turnOnUrl = computed(() => disabledFeature.value ? features.value?.features[disabledFeature.value]?.turnOnUrl ?? undefined : undefined)

/** The way out when a block's feature is off: remove the node, or (for whoever may) turn its feature on in the store admin. */
const featureActions = computed(() => {
  if (!store.canEdit || !disabledFeature.value) return []
  const feature = featureLabel(disabledFeature.value)
  return [
    { label: t('featureOff.remove'), color: 'warning' as const, variant: 'solid' as const, onClick: remove },
    ...(turnOnUrl.value
      ? [{ label: t('featureOff.turnOn', { feature }), color: 'warning' as const, variant: 'outline' as const, trailingIcon: 'i-lucide-external-link', to: turnOnUrl.value, target: '_blank' }]
      : []),
  ]
})

/** Why Django refused the last save, or would refuse the publish, because of the selected node itself (hidden, there twice, not taken here, a form with no field): a setting's reason is shown at the setting. */
const refusals = computed(() => {
  const current = selection.value
  if (!current) return []
  return [...autosave.saves[current.documentKey]?.problems ?? [], ...publish.of(current.documentKey, current.nodeId)]
    .filter(({ path }) => builderNodeProblem(path, current.nodeId))
    .map(problemText)
})

/** Whether the assistant is working on the selected node (a soft marker: nothing is locked). */
const assistantWorking = computed(() => {
  const current = selection.value
  const working = assistant.working
  return Boolean(current && working && working.documentKey === current.documentKey && working.nodeId === current.nodeId)
})

/** Where the selected node lives, as the outline names it: a section group, or this page. */
const context = computed(() => {
  const key = selection.value?.documentKey
  if (!key) return ''
  const group = BUILDER_EDITOR_GROUPS.find(name => key === builderDocumentKey('group', name))
  return group ? groupLabel(group) : t('page')
})

// While another language is edited, the pane says which, so a change is
// never taken for the page's own text.
const { locale, panel } = useBuilderEditorView()
const translating = computed(() => locale.value === DEFAULT_LOCALE ? undefined : toUiLocales([locale.value])[0]?.name)
</script>

<template>
  <section
    v-if="panel === 'theme'"
    class="flex flex-col gap-4"
    aria-labelledby="builder-inspector-title"
  >
    <header>
      <h2
        id="builder-inspector-title"
        tabindex="-1"
        class="truncate text-base font-semibold"
      >
        {{ t('theme') }}
      </h2>
    </header>
    <BuilderThemePanel />
  </section>
  <section
    v-else-if="panel === 'brand-voice'"
    class="flex flex-col gap-4"
    aria-labelledby="builder-inspector-title"
  >
    <header>
      <h2
        id="builder-inspector-title"
        tabindex="-1"
        class="truncate text-base font-semibold"
      >
        {{ t('brandVoice') }}
      </h2>
    </header>
    <BuilderBrandVoicePanel />
  </section>
  <section
    v-else-if="panel === 'page'"
    class="flex flex-col gap-4"
    aria-labelledby="builder-inspector-title"
  >
    <header>
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs text-muted">
          {{ t('page') }}
        </p>
        <UBadge
          v-if="translating"
          color="info"
          variant="subtle"
          size="sm"
          icon="i-lucide-languages"
          :label="t('translating', { language: translating })"
        />
      </div>
      <h2
        id="builder-inspector-title"
        tabindex="-1"
        class="truncate text-base font-semibold"
      >
        {{ t('pageSettings') }}
      </h2>
    </header>
    <BuilderPageSettings />
  </section>
  <section
    v-else-if="selection"
    class="flex flex-col gap-4"
    aria-labelledby="builder-inspector-title"
  >
    <header>
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs text-muted">
          {{ context }}
        </p>
        <UBadge
          v-if="translating"
          color="info"
          variant="subtle"
          size="sm"
          icon="i-lucide-languages"
          :label="t('translating', { language: translating })"
        />
      </div>
      <h2
        id="builder-inspector-title"
        tabindex="-1"
        class="truncate text-base font-semibold"
      >
        {{ selection.label }}
      </h2>
    </header>
    <UAlert
      v-if="assistantWorking"
      icon="i-lucide-sparkles"
      color="neutral"
      variant="subtle"
      :title="t('assistantWorking.title')"
      :description="t('assistantWorking.description')"
      :actions="[{ label: t('assistantWorking.stop'), color: 'neutral', variant: 'outline', icon: 'i-lucide-square', size: 'xs', onClick: assistant.stop }]"
    />
    <UAlert
      v-if="disabledFeature"
      color="warning"
      variant="subtle"
      icon="i-lucide-circle-off"
      :title="t('featureOff.title', { feature: featureLabel(disabledFeature) })"
      :description="turnOnUrl ? t('featureOff.descriptionTurnOn') : t('featureOff.description')"
      :actions="featureActions"
    />
    <UAlert
      v-if="refusals.length"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :title="t('refused')"
    >
      <template #description>
        <ul class="flex flex-col gap-1">
          <li
            v-for="reason in refusals"
            :key="reason"
          >
            {{ reason }}
          </li>
        </ul>
      </template>
    </UAlert>
    <UAlert
      v-if="selection.anchor"
      color="neutral"
      variant="subtle"
      icon="i-lucide-lock"
      :title="t(selection.group ? 'locked.titleGroup' : 'locked.title')"
      :description="t(selection.group ? `locked.${selection.group}` : selection.staysFirst ? 'locked.staysFirst' : 'locked.description')"
    />
    <BuilderSettingsForm
      :key="`${selection.documentKey}/${selection.nodeId}`"
      :document-key="selection.documentKey"
      :node-id="selection.nodeId"
    />
  </section>
  <UEmpty
    v-else
    icon="i-lucide-mouse-pointer-click"
    variant="naked"
    :title="t('empty.title')"
    :description="t('empty.description')"
  />
</template>

<i18n lang="yaml">
el:
  page: Αυτή η σελίδα
  refused: Γιατί δεν αποθηκεύτηκε
  locked:
    title: Η σελίδα τη χρειάζεται
    description: Αυτή η ενότητα είναι ο σκοπός της σελίδας, γι' αυτό είναι πάντα εκεί, μία φορά. Μπορείτε μόνο να τη μετακινήσετε. Βάλτε άλλες ενότητες πάνω ή κάτω από αυτήν.
    staysFirst: Αυτή η ενότητα είναι ο σκοπός της σελίδας, γι' αυτό είναι πάντα εκεί, μία φορά και πρώτη. Βάλτε άλλες ενότητες κάτω από αυτήν.
    titleGroup: Κάθε σελίδα τη χρειάζεται
    header: Το λογότυπο και το μενού, και όπου τα έχει το κατάστημα η αναζήτηση, ο λογαριασμός και το καλάθι, είναι πάντα εδώ, αλλιώς ο πελάτης δεν βρίσκει τον δρόμο του. Βάλτε άλλες ενότητες πάνω ή κάτω από αυτήν.
    footer: Τα στοιχεία της επιχείρησης, οι όροι, η υπαναχώρηση και οι ρυθμίσεις cookies είναι πάντα εδώ, όπως ζητά ο νόμος. Τα υπόλοιπα τα βγάζετε από εδώ κάτω.
  pageSettings: Ρυθμίσεις σελίδας
  theme: Θέμα του καταστήματος
  brandVoice: Οδηγός επωνυμίας
  translating: "Μετάφραση: {language}"
  assistantWorking:
    title: Ο βοηθός δουλεύει σε αυτή την ενότητα
    description: Συνεχίστε κανονικά. Αν την αλλάξετε, κρατιέται η δική σας αλλαγή και οι προτάσεις του σημειώνονται ως «Δεν ισχύει πια».
    stop: Διακοπή
  featureOff:
    title: "Χρειάζεται {feature}, που είναι κλειστό σε αυτό το κατάστημα"
    description: Παραμένει κρυφό στο κατάστημα όσο η λειτουργία είναι κλειστή. Αφαιρέστε το, ή ζητήστε να ανοίξει η λειτουργία.
    descriptionTurnOn: Παραμένει κρυφό στο κατάστημα όσο η λειτουργία είναι κλειστή. Αφαιρέστε το, ή ενεργοποιήστε τη λειτουργία στις ρυθμίσεις του καταστήματος.
    remove: Αφαίρεση
    turnOn: "Ενεργοποιήστε {feature}"
  empty:
    title: Δεν έχει επιλεγεί ενότητα
    description: Διαλέξτε μια ενότητα ή ένα στοιχείο στη δομή της σελίδας για να αλλάξετε τις ρυθμίσεις του.
en:
  page: This page
  refused: Why it was not saved
  locked:
    title: The page needs it
    description: This section is what the page is for, so it is always there, once. You can only move it. Add other sections above or below it.
    staysFirst: This section is what the page is for, so it is always there, once and first. Add other sections below it.
    titleGroup: Every page needs it
    header: The logo and the menu, and where the store has them the search, the account and the cart, are always here, or customers could not find their way. Add other sections above or below it.
    footer: The business details, the terms, withdrawal and the cookie settings are always here, as the law asks. You can leave out the rest below.
  pageSettings: Page settings
  theme: Store theme
  brandVoice: Brand voice
  translating: "Translating: {language}"
  assistantWorking:
    title: The assistant is working on this section
    description: Carry on as usual. If you change it, your edit is kept and the assistant's suggestions are marked "Out of date".
    stop: Stop
  featureOff:
    title: "Needs {feature}, which is off for this store"
    description: It stays hidden on the store until the feature is on. Remove it, or have the feature turned on.
    descriptionTurnOn: It stays hidden on the store until the feature is on. Remove it, or turn the feature on in the store settings.
    remove: Remove
    turnOn: "Turn on {feature}"
  empty:
    title: Nothing selected
    description: Pick a section or a block in the page outline to change its settings.
</i18n>
