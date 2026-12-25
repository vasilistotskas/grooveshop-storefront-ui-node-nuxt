<script lang="ts" setup>
/**
 * A daily limit of an address was reached (`dailyLimitOf`): too many wrong
 * codes, or too many emails of sign-ups. Codes for it work again the next day.
 * With `signIn`, the ways to sign in meanwhile. The same words for every
 * address. Used by every design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
const props = defineProps<{ reached: DailyLimit | undefined, signIn?: boolean }>()

const { t } = useStoreI18n('components/Auth/DailyLimit')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()

const words = computed(() => props.reached && {
  title: t(`${props.reached}.title`),
  description: props.signIn ? t('sign_in.description') : t(`${props.reached}.description`),
})
const actions = computed(() => props.signIn
  ? [
      { label: t('sign_in.password'), to: localePath(authLink('account-login')), color: 'neutral' as const, variant: 'outline' as const },
      { label: t('sign_in.reset'), to: localePath(authLink('account-password-reset')), color: 'neutral' as const, variant: 'outline' as const },
    ]
  : undefined)
</script>

<template>
  <span
    role="status"
    class="sr-only"
  >{{ words ? `${words.title}. ${words.description}` : '' }}</span>
  <UAlert
    v-if="words"
    color="warning"
    variant="soft"
    icon="i-lucide-circle-alert"
    :title="words.title"
    :description="words.description"
    :actions="actions"
  />
</template>

<i18n lang="yaml">
el:
  code_attempts_used_up:
    title: Πολλοί λάθος κωδικοί για σήμερα
    description: Οι κωδικοί για αυτό το email ξαναλειτουργούν αύριο.
  sign_up_mails_used_up:
    title: Πολλά email για σήμερα
    description: Διάβασε το τελευταίο που σου στείλαμε. Νέο μπορούμε να στείλουμε αύριο.
  sign_in:
    description: Η σύνδεση με κωδικό μέσω email ξαναλειτουργεί αύριο για αυτό το email. Μέχρι τότε, συνδέσου με άλλον τρόπο.
    password: Σύνδεση με κωδικό πρόσβασης
    reset: Ξέχασα τον κωδικό πρόσβασης
en:
  code_attempts_used_up:
    title: Too many wrong codes for today
    description: Codes for this email work again tomorrow.
  sign_up_mails_used_up:
    title: Too many emails for today
    description: Read the last one we sent you. We can send another tomorrow.
  sign_in:
    description: Signing in with an emailed code works again tomorrow for this email. Until then, sign in another way.
    password: Sign in with your password
    reset: I forgot my password
</i18n>
