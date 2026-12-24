<script lang="ts" setup>
/**
 * The step a code page belongs to has ended (allauth answers 409: nothing is
 * pending any more). The way on is the sign-in page, which fills in the
 * address the shopper gave (`useAuthAddress`); for a signed-in shopper
 * verifying an added address (`addingEmail`), their email addresses. Used by
 * every design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
const props = defineProps<{ ended: boolean, addingEmail?: boolean }>()

const { t } = useStoreI18n('components/Auth/StepEnded')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { signIn } = useAuthLinks()

const words = computed(() => props.addingEmail
  ? { title: t('email.title'), description: t('email.description'), action: t('email.action'), to: localePath('account-email') }
  : { title: t('title'), description: t('description'), action: t('action'), to: localePath(signIn.value) })
</script>

<template>
  <span
    role="status"
    class="sr-only"
  >{{ ended ? `${words.title}. ${words.description}` : '' }}</span>
  <UAlert
    v-if="ended"
    color="warning"
    variant="soft"
    icon="i-lucide-circle-alert"
    :title="words.title"
    :description="words.description"
    :actions="[{ label: words.action, to: words.to, color: 'neutral', variant: 'outline' }]"
  />
</template>

<i18n lang="yaml">
el:
  title: Αυτή η διαδικασία σύνδεσης έληξε
  description: Ξεκίνα ξανά από τη σελίδα σύνδεσης.
  action: Ξεκίνα ξανά
  email:
    title: Ο κωδικός έληξε
    description: Άλλαξε ξανά το email σου για να λάβεις νέο κωδικό.
    action: Διευθύνσεις email
en:
  title: This sign-in has ended
  description: Start again from the sign-in page.
  action: Start again
  email:
    title: This code has expired
    description: Change your email again to get a new one.
    action: Email addresses
</i18n>
