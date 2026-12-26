<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/LoginCodeConfirm')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()
const { isMobileOrTablet } = useDevice()
const limited = ref(false)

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
    to: localePath(authLink('account-login-code')),
    label: t('breadcrumb.items.account-login-code.label'),
    icon: t('breadcrumb.items.account-login-code.icon'),
  },
  {
    to: localePath(authLink('account-login-code-confirm')),
    label: t('breadcrumb.items.account-login-code-confirm.label'),
    icon: t('breadcrumb.items.account-login-code-confirm.icon'),
    current: true,
  },
])
</script>

<template>
  <!-- 5 minutes: Django's ACCOUNT_LOGIN_BY_CODE_TIMEOUT is 300 s. -->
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
              <UIcon
                name="i-heroicons-shield-check" class="size-12 text-primary"
              />
            </div>
            <h1 class="text-2xl font-bold text-highlighted">
              {{ t('title') }}
            </h1>
            <p
              v-if="!limited"
              class="mt-2 text-sm text-muted"
            >
              {{ t('description') }}
            </p>
          </div>

          <UAlert
            v-if="!limited"
            color="warning"
            variant="soft"
            icon="i-heroicons-clock"
            :description="t('countdown_text')"
          />

          <WebsideAccountLoginCodeConfirmForm @limited="limited = true" />
        </div>
      </UPageCard>
    </UContainer>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  title: Επιβεβαίωση κωδικού
  description: Ο κωδικός λήγει σύντομα, οπότε πρέπει να είσαι γρήγορος.
  countdown_text: Ο κωδικός λήγει μετά από 5 λεπτά.
  breadcrumb:
    items:
      account-login:
        label: Σύνδεση
        icon: i-heroicons-arrow-right-on-rectangle
      account-login-code:
        label: Κωδικός μίας χρήσης
        icon: i-heroicons-envelope
      account-login-code-confirm:
        label: Επιβεβαίωση
        icon: i-heroicons-check-circle
en:
  title: Confirm code
  description: The code expires soon, so please enter it quickly.
  countdown_text: The code expires after 5 minutes.
  breadcrumb:
    items:
      account-login:
        label: Sign in
        icon: i-heroicons-arrow-right-on-rectangle
      account-login-code:
        label: One-time code
        icon: i-heroicons-envelope
      account-login-code-confirm:
        label: Confirm
        icon: i-heroicons-check-circle
</i18n>
