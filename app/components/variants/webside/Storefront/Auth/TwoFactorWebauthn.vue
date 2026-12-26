<script lang="ts" setup>
const emit = defineEmits(['getWebAuthnRequestOptionsForAuthentication', 'authenticateUsingWebAuthn'])

const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/TwoFactorWebauthn')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()

const items = computed(() => [
  {
    to: localePath('index'),
    label: t('breadcrumb.items.index.label'),
    icon: t('breadcrumb.items.index.icon'),
  },
  {
    to: localePath(authLink('account-login')),
    label: t('breadcrumb.items.account-login.label'),
    icon: t('breadcrumb.items.account-login.icon'),
  },
  {
    to: localePath(authLink('account-2fa-authenticate-webauthn')),
    label: t('breadcrumb.items.account-2fa-authenticate-webauthn.label'),
    icon: t('breadcrumb.items.account-2fa-authenticate-webauthn.icon'),
    current: true,
  },
])

await useAuthEventGuard(AuthChangeEvent.FLOW_UPDATED)

const { loading, failed: hasError, submit: onSubmit } = useWebAuthnChallenge('authenticate', {
  success: () => ({
    title: t('success.title'),
    description: t('success.description'),
    color: 'success',
    icon: 'i-heroicons-check-circle',
  }),
  onDone: () => {
    emit('getWebAuthnRequestOptionsForAuthentication')
    emit('authenticateUsingWebAuthn')
  },
})
</script>

<template>
  <div class="flex min-h-[calc(100dvh-4rem)] items-start justify-center p-4">
    <UContainer class="max-w-2xl">
      <UBreadcrumb
        :items="items"
        :ui="{
          item: `
            text-primary-950
            dark:text-primary-50
          `,
          root: `
            text-xs
            md:text-base
          `,
        }"
        class="mb-6"
      />

      <UPageCard variant="outline">
        <div class="space-y-6">
          <div class="text-center">
            <div class="mb-4 inline-flex items-center justify-center">
              <UIcon
                name="i-heroicons-finger-print" class="size-12 text-success"
              />
            </div>
            <h1 class="text-2xl font-bold text-highlighted">
              {{ t('use.security.key') }}
            </h1>
            <p class="mt-2 text-sm text-muted">
              {{ t('description') }}
            </p>
          </div>

          <UAlert
            v-if="hasError"
            color="error"
            variant="soft"
            icon="i-heroicons-exclamation-circle"
            :title="t('error.title')"
            :description="t('error.description')"
            close
            @update:open="hasError = false"
          />

          <UAlert
            color="info"
            variant="soft"
            icon="i-heroicons-information-circle"
          >
            <template #description>
              <ul class="space-y-1 text-xs">
                <li class="flex items-center gap-1.5">
                  <UIcon name="i-heroicons-check-circle" class="size-4 shrink-0" />
                  <span>{{ t('steps.1') }}</span>
                </li>
                <li class="flex items-center gap-1.5">
                  <UIcon name="i-heroicons-check-circle" class="size-4 shrink-0" />
                  <span>{{ t('steps.2') }}</span>
                </li>
                <li class="flex items-center gap-1.5">
                  <UIcon name="i-heroicons-check-circle" class="size-4 shrink-0" />
                  <span>{{ t('steps.3') }}</span>
                </li>
              </ul>
            </template>
          </UAlert>

          <WebsideAccount2FaAuthenticateFlow :authenticator-type="AuthenticatorType.WEBAUTHN">
            <UButton
              :loading="loading"
              :disabled="loading"
              block
              size="xl"
              color="neutral"
              variant="subtle"
              icon="i-heroicons-finger-print"
              @click="onSubmit"
            >
              {{ t('submit') }}
            </UButton>
          </WebsideAccount2FaAuthenticateFlow>
        </div>
      </UPageCard>
    </UContainer>
  </div>
</template>

<i18n lang="yaml">
el:
  description: Χρησιμοποίησε το κλειδί ασφαλείας ή τη βιομετρική σου ταυτοποίηση
  success:
    title: Συνδέθηκες
    description: Η ταυτοποίηση ολοκληρώθηκε επιτυχώς!
  error:
    title: Σφάλμα ταυτοποίησης
    description: Δεν ήταν δυνατή η επαλήθευση με το κλειδί ασφαλείας. Παρακαλώ δοκίμασε ξανά.
  steps:
    1: Κάνε κλικ στο κουμπί παρακάτω
    2: Ακολούθησε τις οδηγίες στη συσκευή σου
    3: Χρησιμοποίησε το δακτυλικό σου αποτύπωμα ή το κλειδί ασφαλείας
  use:
    security:
      key: Χρησιμοποίησε το κλειδί ασφαλείας
  breadcrumb:
    items:
      account-login:
        label: Σύνδεση
        icon: i-heroicons-arrow-right-on-rectangle
      account-2fa-authenticate-webauthn:
        label: Κλειδί
        icon: i-heroicons-lock-closed
en:
  description: Use your security key or biometric authentication
  success:
    title: You are signed in
    description: Verification completed successfully!
  error:
    title: Verification failed
    description: Could not verify with your security key. Please try again.
  steps:
    1: Click the button below
    2: Follow the instructions on your device
    3: Use your fingerprint or security key
  use:
    security:
      key: Use your security key
  breadcrumb:
    items:
      account-login:
        label: Sign in
        icon: i-heroicons-arrow-right-on-rectangle
      account-2fa-authenticate-webauthn:
        label: Key
        icon: i-heroicons-lock-closed
</i18n>
