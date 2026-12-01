<script lang="ts" setup>
const { t } = useStoreI18n('components/Builder/Shell')

const { status, info, open, signOut } = useBuilderSession()
const tenantStore = useTenantStore()

/**
 * Signing in again goes through the store admin, on the store's own API host,
 * which hands back a fresh ticket. Every store has that host (Django derives
 * it from the store's domain); a config without one offers no sign-in rather
 * than a link that cannot work: the platform's admin has no storefront.
 */
const signInUrl = computed(() => `https://${tenantStore.apiDomain}${BUILDER_ADMIN_ENTRY_PATH}`)
const canSignIn = computed(() => tenantStore.apiDomain !== '' && (status.value === 'signedOut' || status.value === 'invalidTicket'))

onMounted(open)
</script>

<template>
  <BuilderEditor
    v-if="status === 'signedIn' && info"
    :session="info"
    @sign-out="signOut"
  />
  <main
    v-else
    class="flex flex-1 items-center justify-center p-4"
  >
    <UEmpty
      v-if="status === 'loading'"
      loading
      :title="t('loading')"
    />
    <UEmpty
      v-else
      icon="i-lucide-lock"
      :title="t(`${status}.title`)"
      :description="t(`${status}.description`)"
      :actions="canSignIn ? [{ label: t('signIn'), to: signInUrl, external: true, icon: 'i-lucide-log-in' }] : undefined"
    />
  </main>
</template>

<i18n lang="yaml">
el:
  loading: Σύνδεση…
  signIn: Σύνδεση
  signedOut:
    title: Δεν είστε συνδεδεμένοι
    description: Συνδεθείτε με τον λογαριασμό διαχείρισης του καταστήματος για να ανοίξει ο επεξεργαστής.
  invalidTicket:
    title: Ο σύνδεσμος δεν ισχύει πια
    description: Ο σύνδεσμος έχει λήξει ή έχει ήδη χρησιμοποιηθεί. Συνδεθείτε ξανά για να ανοίξει ο επεξεργαστής.
  error:
    title: Η σύνδεση απέτυχε
    description: Δοκιμάστε ξανά σε λίγο.
en:
  loading: Signing in…
  signIn: Sign in
  signedOut:
    title: You are not signed in
    description: Sign in with your store admin account to open the editor.
  invalidTicket:
    title: This link is no longer valid
    description: The link has expired or was already used. Sign in again to open the editor.
  error:
    title: Signing in failed
    description: Try again in a moment.
</i18n>
