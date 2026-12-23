<script lang="ts" setup>
/**
 * The sign-in a code page belongs to has ended (allauth answers 409:
 * nothing is pending any more). The way on is the sign-in page, which fills
 * in the address the shopper gave (`useAuthAddress`). Used by every design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
defineProps<{ ended: boolean }>()

const { t } = useStoreI18n('components/Auth/StepEnded')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { signIn } = useAuthLinks()
</script>

<template>
  <span
    role="status"
    class="sr-only"
  >{{ ended ? `${t('title')}. ${t('description')}` : '' }}</span>
  <UAlert
    v-if="ended"
    color="warning"
    variant="soft"
    icon="i-lucide-circle-alert"
    :title="t('title')"
    :description="t('description')"
    :actions="[{ label: t('action'), to: localePath(signIn), color: 'neutral', variant: 'outline' }]"
  />
</template>

<i18n lang="yaml">
el:
  title: Αυτή η διαδικασία σύνδεσης έληξε
  description: Ξεκίνα ξανά από τη σελίδα σύνδεσης.
  action: Ξεκίνα ξανά
en:
  title: This sign-in has ended
  description: Start again from the sign-in page.
  action: Start again
</i18n>
