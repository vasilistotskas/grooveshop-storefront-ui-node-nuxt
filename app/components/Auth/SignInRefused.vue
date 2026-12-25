<script lang="ts" setup>
/**
 * Under a sign-in form whose email and password were refused: what to do next.
 * An account is made when the code of its sign-up is entered, so a shopper who
 * left that page has none to sign in to, and is asked about it. The same words
 * for every address: they follow the answer, never the address typed. Used by
 * every design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
defineProps<{ refused: boolean }>()

const { t } = useStoreI18n('components/Auth/SignInRefused')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()

const actions = computed(() => [
  { label: t('sign_up'), to: localePath(authLink('account-signup')), color: 'neutral' as const, variant: 'outline' as const },
  { label: t('reset'), to: localePath(authLink('account-password-reset')), color: 'neutral' as const, variant: 'outline' as const },
])
</script>

<template>
  <span
    role="status"
    class="sr-only"
  >{{ refused ? `${t('title')}. ${t('description')}` : '' }}</span>
  <UAlert
    v-if="refused"
    color="warning"
    variant="soft"
    icon="i-lucide-circle-alert"
    :title="t('title')"
    :description="t('description')"
    :actions="actions"
  />
</template>

<i18n lang="yaml">
el:
  title: Έκανες εγγραφή και δεν έγραψες τον κωδικό που σου στείλαμε με email;
  description: Ο λογαριασμός δημιουργείται μόλις τον γράψεις. Αν έκλεισες εκείνη τη σελίδα, κάνε ξανά εγγραφή.
  sign_up: Νέα εγγραφή
  reset: Ξέχασα τον κωδικό μου
en:
  title: Did you sign up without entering the code we emailed you?
  description: Your account is created once you enter it. If you closed that page, sign up again.
  sign_up: Sign up again
  reset: I forgot my password
</i18n>
