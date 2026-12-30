<script lang="ts" setup>
const { t } = useStoreI18n('components/Builder/History')
const store = useBuilderEditorStore()
const autosave = useBuilderAutosaveStore()

/**
 * The icon of each save state, and its colour. The colour goes on the icon
 * only: the semantic colours are fills, too light to be text.
 */
const STATUS: Record<BuilderSaveState, { icon: string, tone: string }> = {
  saved: { icon: 'i-lucide-check', tone: 'text-success' },
  pending: { icon: 'i-lucide-circle-dot', tone: 'text-muted' },
  saving: { icon: 'i-lucide-loader-circle', tone: 'text-muted' },
  retrying: { icon: 'i-lucide-cloud-off', tone: 'text-warning' },
  conflict: { icon: 'i-lucide-users', tone: 'text-error' },
  invalid: { icon: 'i-lucide-circle-alert', tone: 'text-error' },
  signedOut: { icon: 'i-lucide-log-out', tone: 'text-error' },
  failed: { icon: 'i-lucide-circle-alert', tone: 'text-error' },
}

const status = computed(() => STATUS[autosave.overall])
</script>

<template>
  <div
    v-if="store.canEdit"
    class="flex min-w-0 items-center gap-1"
  >
    <UTooltip
      :text="t('undo')"
      :kbds="['meta', 'z']"
    >
      <UButton
        icon="i-lucide-undo-2"
        color="neutral"
        variant="ghost"
        :aria-label="t('undo')"
        :disabled="!store.canUndo"
        @click="() => { store.undo() }"
      />
    </UTooltip>
    <UTooltip
      :text="t('redo')"
      :kbds="['meta', 'shift', 'z']"
    >
      <UButton
        icon="i-lucide-redo-2"
        color="neutral"
        variant="ghost"
        :aria-label="t('redo')"
        :disabled="!store.canRedo"
        @click="() => { store.redo() }"
      />
    </UTooltip>
    <!-- Where the bar has no room for their texts, the status and Retry are icons: the tooltips keep what they say. -->
    <UTooltip :text="t(`status.${autosave.overall}`)">
      <span
        role="status"
        tabindex="0"
        class="
          ms-1 flex min-w-0 items-center gap-1 rounded-sm text-sm
          whitespace-nowrap text-toned outline-primary
          focus-visible:outline-2
        "
      >
        <UIcon
          :name="status.icon"
          class="size-4 shrink-0"
          :class="[status.tone, autosave.overall === 'saving' ? `
            animate-spin
            motion-reduce:animate-none
          ` : '', autosave.overall === 'failed' && 'max-sm:hidden']"
        />
        <span
          class="
            truncate
            max-md:sr-only
            @max-[33rem]/actions:sr-only
          "
        >{{ t(`status.${autosave.overall}`) }}</span>
      </span>
    </UTooltip>
    <!-- On a phone it stands for the status too, whose icon leaves it the room. -->
    <UTooltip
      v-if="autosave.overall === 'failed'"
      :text="t('retry')"
    >
      <UButton
        color="error"
        variant="outline"
        size="sm"
        icon="i-lucide-rotate-cw"
        :aria-label="t('retry')"
        @click="autosave.retry"
      >
        <span
          class="
            max-sm:hidden
            @max-[53rem]/actions:hidden
          "
        >{{ t('retry') }}</span>
      </UButton>
    </UTooltip>
  </div>
</template>

<i18n lang="yaml">
el:
  undo: Αναίρεση
  redo: Επανάληψη
  retry: Δοκιμάστε ξανά
  status:
    saved: Αποθηκεύτηκε
    pending: Αλλαγές προς αποθήκευση
    saving: Αποθήκευση…
    retrying: Χωρίς σύνδεση, νέα προσπάθεια
    conflict: Κάποιος άλλος αποθήκευσε
    invalid: Δεν αποθηκεύτηκε
    signedOut: Η σύνδεση έληξε
    failed: Η αποθήκευση απέτυχε
en:
  undo: Undo
  redo: Redo
  retry: Try again
  status:
    saved: Saved
    pending: Unsaved changes
    saving: Saving…
    retrying: Offline, retrying
    conflict: Someone else saved
    invalid: Not saved
    signedOut: Signed out
    failed: Saving failed
</i18n>
