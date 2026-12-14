<script lang="ts" setup>
const { t } = useStoreI18n('components/Builder/WhatsNew')

const summary = ref<WhatsNewSummary>()

// After the editor has drawn: the button is a convenience, the editor never waits for it.
onMounted(async () => {
  try {
    summary.value = await $api<WhatsNewSummary>('/api/builder/whats-new')
  }
  catch (error) {
    // Without the count there is no button; the editor works on.
    log.warn({ tag: 'builder', message: 'whats new summary failed', error })
  }
})
</script>

<template>
  <UChip
    v-if="summary"
    :show="summary.unread > 0"
    :text="summary.unread"
    color="warning"
    inset
  >
    <UButton
      :to="summary.url"
      target="_blank"
      icon="i-lucide-megaphone"
      :label="t('label')"
      color="neutral"
      variant="ghost"
      size="xs"
    />
  </UChip>
</template>

<i18n lang="yaml">
el:
  label: Τι νέο υπάρχει
en:
  label: What's new
</i18n>
