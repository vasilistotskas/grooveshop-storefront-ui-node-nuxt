<script lang="ts" setup>
const emit = defineEmits(['confirmLoginCode', 'limited'])

const { resendLoginCode } = useAllAuthAuthentication()

const { t } = useStoreI18n('components/Account/Login/Code/ConfirmForm')

const { code, codeString, hasError, ended, limit, schema, onSubmit } = useLoginCodeConfirm({
  welcome: () => ({
    title: t('logged_in'),
    description: t('welcome_back'),
    color: 'success',
    icon: 'i-heroicons-check-circle',
  }),
  onConfirmed: () => emit('confirmLoginCode'),
})
// The page around the form stops asking for a code too.
watch(limit, () => emit('limited'))
</script>

<template>
  <UForm
    :schema="schema"
    :state="{ code: codeString }"
    class="flex flex-col gap-6"
    @error="scrollToFirstFormError"
    @submit="onSubmit"
  >
    <AuthDailyLimit
      :reached="limit"
      other-way="sign-in"
    />

    <UFormField
      v-if="!limit"
      name="code"
      :label="t('code_label')"
      :ui="HIDDEN_LABEL_FIELD_UI"
    >
      <UPinInput
        ref="codeInput"
        v-model="code"
        :length="6"
        type="text"
        otp
        size="xl"
        :aria-label="t('code_label')"
      />
    </UFormField>

    <AuthStepEnded :ended="ended" />

    <UAlert
      v-if="hasError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      :title="t('error.title')"
      :description="t('error.description')"
      close
      @update:open="hasError = false"
    />

    <UButton
      v-if="!limit"
      :label="t('submit')"
      :disabled="codeString.length !== 6"
      size="lg"
      block
      type="submit"
    />

    <AuthResendCode
      v-if="!limit"
      :send="resendLoginCode"
      start-over="account-login-code"
      @limited="limit = $event"
    />
  </UForm>
</template>

<i18n lang="yaml">
el:
  code_label: Κωδικός 6 ψηφίων
  submit: Σύνδεση
  logged_in: Συνδέθηκες
  welcome_back: Καλώς ήρθες ξανά
  error:
    title: Μη έγκυρος κωδικός
    description: Ο κωδικός δεν είναι σωστός ή έχει λήξει.
  validation:
    required: Απαιτείται κωδικός
    code:
      length: Ο κωδικός πρέπει να έχει 6 ψηφία
en:
  code_label: 6-digit code
  submit: Sign in
  logged_in: You are signed in
  welcome_back: Welcome back
  error:
    title: That code is not valid
    description: The code you entered is not valid, or it has expired.
  validation:
    required: A code is required
    code:
      length: The code must be 6 digits
</i18n>
