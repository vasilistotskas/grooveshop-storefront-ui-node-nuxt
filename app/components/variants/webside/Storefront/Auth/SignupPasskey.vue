<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/SignupPasskey')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()
const { isMobileOrTablet } = useDevice()

const items = computed(() => [
  {
    to: localePath('index'),
    label: t('breadcrumb.items.index.label'),
    icon: t('breadcrumb.items.index.icon'),
  },
  {
    to: localePath(authLink('account-signup')),
    label: t('breadcrumb.items.account-signup.label'),
    icon: t('breadcrumb.items.account-signup.icon'),
  },
  {
    to: localePath(authLink('account-signup-passkey')),
    label: t('breadcrumb.items.account-signup-passkey.label'),
    icon: t('breadcrumb.items.account-signup-passkey.icon'),
    current: true,
  },
])

useSeoMeta({
  title: t('title'),
})
useHead({
  title: t('title'),
})
</script>

<template>
  <WebsidePageWrapper
    class="
      mt-0! flex flex-col gap-0 p-0
      md:mt-4!
    "
  >
    <UBreadcrumb
      :items="items"
      :ui="{
        item: isMobileOrTablet ? `
          text-primary-950
          dark:text-primary-50
        ` : `
          text-primary-950
          dark:text-primary-50
        `,
        root: `
          text-xs
          md:text-base
        `,
      }"
      class="
        relative mx-auto w-auto max-w-full bg-transparent px-4! pt-2!
        sm:max-w-xl
        md:mb-5 md:w-full md:pt-0!
        dark:bg-transparent
      "
    />
    <UContainer
      class="
        mt-12 w-xl max-w-full
        sm:px-0
        md:mt-0
        lg:px-0
      "
    >
      <UPageCard variant="outline" class="w-full max-w-full">
        <div class="space-y-6">
          <div class="text-center">
            <div class="mb-4 inline-flex items-center justify-center">
              <UIcon name="i-heroicons-key" class="size-12 text-primary" />
            </div>
            <h1 class="text-2xl font-bold text-highlighted">
              {{ t('title') }}
            </h1>
            <p class="mt-2 text-sm text-muted">
              {{ t('subtitle') }}
            </p>
          </div>

          <UAlert
            color="info"
            variant="soft"
            icon="i-heroicons-information-circle"
          >
            <template #title>
              {{ t('info.title') }}
            </template>
            <template #description>
              {{ t('info.description') }}
            </template>
          </UAlert>

          <WebsideAccountSignupPasskeyForm />
        </div>
      </UPageCard>
    </UContainer>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  title: Εγγραφή με κωδικό μιας χρήσης
  subtitle: Χρησιμοποίησε το κλειδί πρόσβασης για ασφαλή σύνδεση
  info:
    title: Τι είναι το κλειδί πρόσβασης;
    description: Τα κλειδιά πρόσβασης είναι ασφαλέστερα από κωδικούς πρόσβασης και χρησιμοποιούν τη βιομετρική σου ταυτοποίηση ή το PIN της συσκευής σου.
  breadcrumb:
    items:
      account-signup:
        label: Εγγραφή
        icon: i-heroicons-arrow-right-on-rectangle
      account-signup-passkey:
        label: Κλειδί
        icon: i-heroicons-key
en:
  title: Sign up with a passkey
  subtitle: Use your passkey for secure sign-in
  info:
    title: What is a passkey?
    description: Passkeys are safer than passwords and use your biometric authentication or device PIN.
  breadcrumb:
    items:
      account-signup:
        label: Sign up
        icon: i-heroicons-arrow-right-on-rectangle
      account-signup-passkey:
        label: Key
        icon: i-heroicons-key
</i18n>
