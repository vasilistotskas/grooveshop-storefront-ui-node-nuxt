<script lang="ts" setup>
/**
 * A section's button that copies the code of one of the store's offers. The
 * code is on the button, to read, and the toast says it was copied, which
 * assistive technology reads out; where the browser refuses, the toast says so
 * and gives the code (`useCopy`). It draws nothing itself
 * (`PageSection/Button`).
 */
const props = defineProps<{
  action: CodeButtonAction
  /** The merchant's words, or none. */
  label?: string
}>()

defineSlots<{ default(props: ButtonActionDrawing): unknown }>()

const { t } = useStoreI18n('components/PageSection/Action/CopyCode')
const toast = useToast()
const { copy } = useCopy()

async function copyCode() {
  const { code } = props.action
  if (!await copy(code, { reveal: true })) return
  toast.add({ title: t('copied'), description: code, color: 'success', icon: 'i-lucide-circle-check' })
}
</script>

<template>
  <slot
    :label="label || t('label')"
    :code="action.code"
    :control="{ onClick: copyCode }"
  />
</template>

<i18n lang="yaml">
el:
  label: Αντιγραφή κωδικού
  copied: Ο κωδικός αντιγράφηκε
en:
  label: Copy the code
  copied: Code copied
</i18n>
