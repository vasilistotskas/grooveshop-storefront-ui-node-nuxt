<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Account/Login/FormModal')
const { isMobileOrTablet } = useDevice()
const isOpen = defineModel<boolean>({ default: false })

useCloseOnSignIn(isOpen)
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :fullscreen="isMobileOrTablet"
    :title="t('title')"
    :description="t('description')"
  >
    <template #content>
      <UCard
        class="relative"
        :ui="{
          body: isMobileOrTablet? `
            p-0
            sm:p-0
          ` : `
            p-0
            sm:p-0
          `,
        }"
      >
        <UButton
          color="neutral"
          variant="ghost"
          size="xl"
          icon="i-heroicons-x-mark-20-solid"
          class="absolute top-4 right-4 z-50"
          :ui="{
            base: `
              absolute top-4 right-4 z-50 cursor-pointer
              hover:bg-transparent
            `,
          }"
          :aria-label="t('close')"
          @click="() => { isOpen = false }"
        />
        <WebsideAccountLoginForm
          class="
            p-4
            md:p-8
          "
        />
      </UCard>
    </template>
  </UModal>
</template>

<i18n lang="yaml">
el:
  title: Σύνδεση
  close: Κλείσιμο
  description: Συνδέσου για να συνεχίσεις
en:
  title: Sign in
  close: Close
  description: Sign in to continue
</i18n>
