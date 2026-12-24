<script lang="ts" setup>
/**
 * The code was right, but the address is another account's (allauth's
 * `email_taken`), so it cannot be used: the way on is another address, at
 * `to`, or through the page's own change form (`change`). Used by every
 * design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
const props = defineProps<{ taken: boolean, to?: string }>()
const emit = defineEmits<{ change: [] }>()

const { t } = useStoreI18n('components/Auth/EmailTaken')

const action = computed(() => ({
  label: t('action'),
  to: props.to,
  onClick: props.to ? undefined : () => emit('change'),
}))
</script>

<template>
  <span
    role="status"
    class="sr-only"
  >{{ taken ? `${t('title')}. ${t('description')}` : '' }}</span>
  <UAlert
    v-if="taken"
    color="error"
    variant="soft"
    icon="i-lucide-circle-alert"
    :title="t('title')"
    :description="t('description')"
    :actions="[{ ...action, color: 'neutral', variant: 'outline' }]"
  />
</template>

<i18n lang="yaml">
el:
  title: Αυτή η διεύθυνση ανήκει σε άλλον λογαριασμό
  description: Χρησιμοποίησε μια άλλη διεύθυνση.
  action: Άλλη διεύθυνση
en:
  title: This address belongs to another account
  description: Use a different address.
  action: Use another address
</i18n>
