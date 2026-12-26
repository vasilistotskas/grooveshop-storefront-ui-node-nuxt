<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/Login')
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
    to: localePath(authLink('account-login')),
    label: t('breadcrumb.items.account-login.label'),
    icon: t('breadcrumb.items.account-login.icon'),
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
      class="mx-auto w-xl max-w-full p-0!"
      :ui="{
        root: isMobileOrTablet? 'rounded-none ring-0' : '',
        body: isMobileOrTablet? 'p-0' : `
          px-4 py-5
          sm:p-6
        `,
      }"
    >
      <WebsideAccountLoginForm />
    </UCard>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  title: Σύνδεση
  breadcrumb:
    items:
      account-login:
        label: Σύνδεση
        icon: i-heroicons-arrow-right-on-rectangle
en:
  title: Sign in
  breadcrumb:
    items:
      account-login:
        label: Sign in
        icon: i-heroicons-arrow-right-on-rectangle
</i18n>
