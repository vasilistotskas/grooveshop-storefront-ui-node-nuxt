<script lang="ts" setup>
/**
 * A daily limit of an address was reached (`dailyLimitOf`): too many wrong
 * codes, or too many emails of sign-ups. Codes for it work again the next day.
 * `otherWay` offers what to do meanwhile: the other ways to sign in, or to
 * confirm that it is them. The same words for every address. Used by every
 * design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
const props = defineProps<{ reached: DailyLimit | undefined, otherWay?: 'sign-in' | 'reauthenticate' }>()

const { t } = useStoreI18n('components/Auth/DailyLimit')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()
const next = returnPath(useRoute().query.next)

const words = computed(() => props.reached && {
  title: t(`${props.reached}.title`),
  description: t(`${props.otherWay ?? props.reached}.description`),
})
const actions = computed(() => {
  if (!props.otherWay) return undefined
  const links = props.otherWay === 'sign-in'
    ? [
        { label: t('sign-in.password'), to: authLink('account-login') },
        { label: t('sign-in.reset'), to: authLink('account-password-reset') },
      ]
    : [{ label: t('reauthenticate.other'), to: { name: 'account-reauthenticate' as const, query: next ? { next } : undefined } }]
  return links.map(({ label, to }) => ({ label, to: localePath(to), color: 'neutral' as const, variant: 'outline' as const }))
})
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
  sign-in:
    description: Η σύνδεση με κωδικό μέσω email ξαναλειτουργεί αύριο για αυτό το email. Μέχρι τότε, συνδέσου με άλλον τρόπο.
    password: Με κωδικό πρόσβασης
    reset: Ξέχασα τον κωδικό μου
  reauthenticate:
    description: Οι κωδικοί για αυτό το email ξαναλειτουργούν αύριο. Μέχρι τότε, επιβεβαίωσε ότι είσαι εσύ με άλλον τρόπο.
    other: Άλλος τρόπος
en:
  code_attempts_used_up:
    title: Too many wrong codes for today
    description: Codes for this email work again tomorrow.
  sign_up_mails_used_up:
    title: Too many emails for today
    description: Read the last one we sent you. We can send another tomorrow.
  sign-in:
    description: Signing in with an emailed code works again tomorrow for this email. Until then, sign in another way.
    password: Sign in with your password
    reset: I forgot my password
  reauthenticate:
    description: Codes for this email work again tomorrow. Until then, confirm it is you another way.
    other: Another way
</i18n>
