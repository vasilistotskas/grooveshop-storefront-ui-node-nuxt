<script lang="ts" setup>
/**
 * A section's button that copies the code of one of the store's offers. The
 * code is on the button, to read, and the toast says it was copied, which
 * assistive technology reads out; where a browser does not let a page copy,
 * the toast says so and gives the code. It draws nothing itself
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
const { copy, copied } = useClipboard()

async function copyCode() {
  const { code } = props.action
  await copy(code)
  toast.add(copied.value
    ? { title: t('copied'), description: code, color: 'success', icon: 'i-lucide-circle-check' }
    : { title: t('failed'), description: code, color: 'warning', icon: 'i-lucide-circle-alert' })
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
  failed: Δεν έγινε αντιγραφή. Γράψε τον κωδικό στο ταμείο.
en:
  label: Copy the code
  copied: Code copied
  failed: The code was not copied. Type it at checkout.
</i18n>
