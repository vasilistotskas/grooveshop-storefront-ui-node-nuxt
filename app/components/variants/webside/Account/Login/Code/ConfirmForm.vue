<script lang="ts" setup>
const emit = defineEmits(['confirmLoginCode', 'limited'])

const { t } = useStoreI18n('components/variants/webside/Account/Login/Code/ConfirmForm')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()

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
  <div class="space-y-6">
    <AuthStepEnded :ended="ended" />

    <AuthDailyLimit
      :reached="limit"
      other-way="sign-in"
    />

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

    <UForm
      v-if="!limit"
      :schema="schema"
      :state="{ code: codeString }"
      class="space-y-6"
      @error="scrollToFirstFormError"
      @submit="onSubmit"
    >
      <UFormField
        name="code"
        :label="t('code_label')"
      >
        <div class="flex justify-center pt-2">
          <UPinInput
            ref="codeInput"
            v-model="code"
            :length="6"
            type="text"
            otp
            size="xl"
            placeholder="○"
            class="gap-2"
            :ui="{ base: 'max-[22.5rem]:w-9' }"
          />
        </div>

        <template #hint>
          <div class="mt-2 text-center text-sm text-muted">
            {{ t('code_hint') }}
          </div>
        </template>
      </UFormField>

      <UButton
        type="submit"
        :disabled="codeString.length !== 6"
        block
        color="neutral"
        variant="subtle"
        size="lg"
        icon="i-heroicons-arrow-right-on-rectangle"
      >
        {{ t('submit') }}
      </UButton>
    </UForm>

    <div
      v-if="!limit"
      class="text-center"
    >
      <USeparator :label="t('separator')" />

      <div class="mt-4 text-sm text-muted">
        {{ t('no_code') }}
        <UButton
          variant="link"
          :to="localePath(authLink('account-login-code'))"
          class="p-0 font-medium"
        >
          {{ t('resend') }}
        </UButton>
      </div>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  code_label: Κωδικός επιβεβαίωσης
  code_hint: Εισάγετε τον 6-ψήφιο κωδικό από το email σας
  submit: Σύνδεση
  logged_in: Συνδεθήκατε επιτυχώς
  welcome_back: Καλώς ήρθατε πίσω!
  error:
    title: Μη έγκυρος κωδικός
    description: Ο κωδικός που εισαγάγατε δεν είναι έγκυρος ή έχει λήξει.
  separator: ή
  no_code: Δεν λάβατε κωδικό;
  resend: Αποστολή ξανά
  validation:
    required: Απαιτείται κωδικός
    code:
      length: Ο κωδικός πρέπει να έχει 6 ψηφία
en:
  code_label: Confirmation code
  code_hint: Enter the 6-digit code from your email
  submit: Sign in
  logged_in: You are signed in
  welcome_back: Welcome back!
  error:
    title: Invalid code
    description: The code you entered is not valid or has expired.
  separator: or
  no_code: Didn't receive a code?
  resend: Resend
  validation:
    required: A code is required
    code:
      length: The code must be 6 digits
</i18n>
