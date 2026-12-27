<script lang="ts" setup>
const { t } = useStoreI18n('components/Builder/NodeActions')
const store = useBuilderEditorStore()
const assistant = useBuilderAssistantStore()
const { selection, move, toggleHidden, duplicate, remove } = useBuilderSelection()

const library = useBuilderLibraryStore()

/** Whether the selected node takes blocks of its own. */
const takesBlocks = computed(() => {
  const current = selection.value
  const document = current && store.opened[current.documentKey]
  const node = current && document ? findBuilderNode(document.copy.draft, current.nodeId) : undefined
  return Boolean(node && builderEditorBlocks.get(builderBlockType(node))?.children.allowed.length)
})

/** Opens the library to add a node right after the selected one, beside it. */
function addBelow(): void {
  const current = selection.value
  const document = current && store.opened[current.documentKey]
  const position = current && document ? builderNodePosition(document.copy, current.nodeId) : undefined
  if (current && position) library.open(current.documentKey, { ...position, index: position.index + 1 })
}

/** Opens the library to add a block at the end of the selected node. */
function addInside(): void {
  const current = selection.value
  const document = current && store.opened[current.documentKey]
  const node = current && document ? findBuilderNode(document.copy.draft, current.nodeId) : undefined
  if (current && node) library.open(current.documentKey, { parentId: current.nodeId, index: node.blockOrder?.length ?? 0 })
}

const confirmingRemove = ref(false)

async function confirmRemove(): Promise<void> {
  confirmingRemove.value = false
  await remove()
}
</script>

<template>
  <div
    v-if="selection && store.canEdit"
    class="flex w-full flex-col gap-2"
  >
    <div class="flex items-center justify-between gap-2">
      <p class="min-w-0 truncate text-xs text-muted">
        {{ selection.label }}
      </p>
      <UButton
        icon="i-lucide-sparkles"
        :label="t('askAssistant')"
        color="neutral"
        variant="soft"
        size="xs"
        class="shrink-0"
        @click="() => assistant.show('section')"
      />
    </div>
    <div
      role="toolbar"
      :aria-label="t('label', { name: selection.label })"
      class="flex items-center gap-1"
    >
      <UTooltip
        v-if="!selection.part"
        :text="t('moveUp')"
        :kbds="['alt', 'arrowup']"
      >
        <UButton
          icon="i-lucide-arrow-up"
          color="neutral"
          variant="ghost"
          :aria-label="t('moveUp')"
          :disabled="!selection.canMoveUp"
          @click="() => move(-1)"
        />
      </UTooltip>
      <UTooltip
        v-if="!selection.part"
        :text="t('moveDown')"
        :kbds="['alt', 'arrowdown']"
      >
        <UButton
          icon="i-lucide-arrow-down"
          color="neutral"
          variant="ghost"
          :aria-label="t('moveDown')"
          :disabled="!selection.canMoveDown"
          @click="() => move(1)"
        />
      </UTooltip>
      <UTooltip
        v-if="!selection.part && !selection.anchor"
        :text="selection.canDuplicate ? t('duplicate') : t('duplicateLimit')"
      >
        <UButton
          icon="i-lucide-copy"
          color="neutral"
          variant="ghost"
          :aria-label="t('duplicate')"
          :disabled="!selection.canDuplicate"
          @click="duplicate"
        />
      </UTooltip>
      <UTooltip
        v-if="selection.canHide"
        :text="selection.hidden ? t('show') : t('hide')"
      >
        <UButton
          :icon="selection.hidden ? 'i-lucide-eye' : 'i-lucide-eye-off'"
          color="neutral"
          variant="ghost"
          :aria-label="selection.hidden ? t('show') : t('hide')"
          :aria-pressed="selection.hidden"
          @click="toggleHidden"
        />
      </UTooltip>
      <UTooltip
        v-if="!selection.part"
        :text="t('addBelow')"
      >
        <UButton
          icon="i-lucide-plus"
          color="neutral"
          variant="ghost"
          :aria-label="t('addBelow')"
          @click="addBelow"
        />
      </UTooltip>
      <UTooltip
        v-if="takesBlocks"
        :text="t('addInside')"
      >
        <UButton
          icon="i-lucide-list-plus"
          color="neutral"
          variant="ghost"
          :aria-label="t('addInside')"
          @click="addInside"
        />
      </UTooltip>
      <UPopover v-if="selection.anchor">
        <UTooltip :text="t('locked.label')">
          <UButton
            icon="i-lucide-lock"
            color="neutral"
            variant="ghost"
            class="ms-auto"
            :aria-label="t('locked.label')"
          />
        </UTooltip>
        <template #content>
          <p class="max-w-72 p-3 text-sm">
            {{ t(selection.group ? 'locked.whyGroup' : selection.staysFirst ? 'locked.whyFirst' : 'locked.why') }}
          </p>
        </template>
      </UPopover>
      <UTooltip
        v-if="selection.canRemove"
        :text="t('remove')"
      >
        <UButton
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          :class="!selection.anchor && 'ms-auto'"
          :aria-label="t('remove')"
          @click="() => { confirmingRemove = true }"
        />
      </UTooltip>
    </div>

    <UModal
      v-model:open="confirmingRemove"
      :title="t('confirm.title', { name: selection.label })"
      :description="t('confirm.description')"
    >
      <template #footer="{ close }">
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            :label="t('confirm.cancel')"
            @click="close"
          />
          <UButton
            color="error"
            :label="t('confirm.remove')"
            @click="confirmRemove"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<i18n lang="yaml">
el:
  label: "Ενέργειες για: {name}"
  moveUp: Μετακίνηση πάνω
  moveDown: Μετακίνηση κάτω
  duplicate: Αντιγραφή
  duplicateLimit: Δεν χωράει άλλο ένα εδώ
  hide: Απόκρυψη από τους πελάτες
  show: Εμφάνιση στους πελάτες
  addBelow: Προσθήκη από κάτω
  addInside: Προσθήκη μέσα
  askAssistant: Ρωτήστε τον βοηθό
  remove: Αφαίρεση
  locked:
    label: Γιατί δεν αφαιρείται
    why: Αυτή η ενότητα είναι ο σκοπός της σελίδας, γι' αυτό είναι πάντα εκεί, μία φορά. Μπορείτε να τη μετακινήσετε και να βάλετε άλλες ενότητες πάνω ή κάτω από αυτήν. Δεν κρύβεται, δεν αντιγράφεται και δεν αφαιρείται.
    whyFirst: Αυτή η ενότητα είναι ο σκοπός της σελίδας, γι' αυτό είναι πάντα εκεί, μία φορά και πρώτη. Βάλτε άλλες ενότητες κάτω από αυτήν. Δεν μετακινείται, δεν κρύβεται, δεν αντιγράφεται και δεν αφαιρείται.
    whyGroup: Κάθε σελίδα του καταστήματος έχει αυτή την ενότητα, μία φορά, γι' αυτό είναι πάντα εκεί. Μπορείτε να τη μετακινήσετε και να βάλετε άλλες ενότητες πάνω ή κάτω από αυτήν. Οι ρυθμίσεις της λένε τι μένει πάντα και τι αλλάζει.
  confirm:
    title: "Αφαίρεση: {name};"
    description: Αφαιρείται μαζί με ό,τι περιέχει. Μπορείτε να το επαναφέρετε με την αναίρεση.
    cancel: Ακύρωση
    remove: Αφαίρεση
en:
  label: "Actions for {name}"
  moveUp: Move up
  moveDown: Move down
  duplicate: Duplicate
  duplicateLimit: There is no room for another one here
  hide: Hide from shoppers
  show: Show to shoppers
  addBelow: Add below
  addInside: Add inside
  askAssistant: Ask the assistant
  remove: Remove
  locked:
    label: Why it can't be removed
    why: This section is what the page is for, so it is always there, once. You can move it, and add other sections above or below it. It can't be hidden, copied or removed.
    whyFirst: This section is what the page is for, so it is always there, once and first. Add other sections below it. It can't be moved, hidden, copied or removed.
    whyGroup: Every page of the store has this section, once, so it is always there. You can move it, and add other sections above or below it. Its settings say what always stays and what you can change.
  confirm:
    title: "Remove {name}?"
    description: It goes with everything inside it. Undo brings it back.
    cancel: Cancel
    remove: Remove
</i18n>
