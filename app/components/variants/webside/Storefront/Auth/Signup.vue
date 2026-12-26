<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/Signup')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()
const { isMobileOrTablet } = useDevice()
// The welcome bonus is promised only where the store gives one.
const welcomeBonus = useWelcomeBonus()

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
    <WebsidePageTitle
      :text="t('title')"
      class="sr-only text-center capitalize"
    />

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
    <UCard
      class="mx-auto w-full max-w-xl p-0!"
      :ui="{
        root: isMobileOrTablet? 'rounded-none ring-0' : '',
        body: isMobileOrTablet? 'p-0' : `
          px-4 py-5
          sm:p-6
        `,
      }"
    >
      <UAlert
        v-if="welcomeBonus"
        color="success"
        variant="soft"
        icon="i-heroicons-gift"
        :description="t('welcome_bonus')"
        class="mb-4"
      />
      <AccountSignupReferralNote class="mb-4" />
      <WebsideAccountSignupForm />
    </UCard>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  title: Εγγραφή
  welcome_bonus: Η πρώτη σου παραγγελία κερδίζει μπόνους καλωσορίσματος.
  breadcrumb:
    items:
      account-signup:
        label: Εγγραφή
        icon: i-heroicons-arrow-right-on-rectangle
en:
  title: Sign up
  welcome_bonus: Your first order earns a welcome bonus.
  breadcrumb:
    items:
      account-signup:
        label: Sign up
        icon: i-heroicons-arrow-right-on-rectangle
</i18n>
