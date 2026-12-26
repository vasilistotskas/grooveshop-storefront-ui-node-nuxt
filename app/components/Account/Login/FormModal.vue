<script lang="ts" setup>
/**
 * Guests can sign in here to comment, like a post or save a product to
 * favourites. The dialog uses the sign-in page’s form and closes itself
 * once the session arrives.
 */
const { t } = useStoreI18n('components/Account/Login/FormModal')
const isOpen = defineModel<boolean>({ default: false })

useCloseOnSignIn(isOpen)
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="t('title')"
    :description="t('description')"
    :ui="{
      ...DIALOG_UI,
      content: `
        ${DIALOG_UI.content}
        max-w-110
      `,
      description: 'text-sm text-muted',
    }"
  >
    <template #body>
      <AccountLoginForm />
    </template>
  </UModal>
</template>

<i18n lang="yaml">
el:
  title: Σύνδεση
  description: Συνδέσου για να συνεχίσεις
en:
  title: Sign in
  description: Sign in to carry on
</i18n>
