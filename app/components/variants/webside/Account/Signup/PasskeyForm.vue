<script lang="ts" setup>
import type { AuthFormField } from '#ui/types'

const emit = defineEmits(['signUpByPasskey'])

const { t } = useStoreI18n('components/variants/webside/Account/Signup/PasskeyForm')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()

const { schema, loading, hasError, marketingOptOut, onSubmit } = useSignUpByPasskey({
  created: () => ({
    title: t('success.title'),
    description: t('success.description'),
    color: 'success',
    icon: 'i-heroicons-check-circle',
  }),
  onSignedUp: () => emit('signUpByPasskey'),
})

const fields: AuthFormField[] = [
  {
    name: 'email',
    type: 'email',
    label: t('email.title'),
    placeholder: 'example@email.com',
    required: true,
  },
]

useKeepTypedInAuthForm(useTemplateRef('authForm'), ['email'])
</script>

<template>
  <div class="space-y-6">
    <UAuthForm
      ref="authForm"
      :schema="schema"
      :fields="fields"
      :loading="loading"
      :submit="{
        label: t('submit'),
        icon: 'i-heroicons-finger-print',
        block: true,
        size: 'lg',
        color: 'neutral',
        variant: 'subtle',
      }"
      @submit="onSubmit"
    >
      <!-- The slot between the email field and the submit button. -->
      <template #validation>
        <MarketingOptOut v-model="marketingOptOut" />
        <UAlert
          v-if="hasError"
          color="error"
          variant="soft"
          icon="i-heroicons-exclamation-circle"
          :title="t('error.title')"
          :description="t('error.description')"
        />
      </template>

      <template #footer>
        <div class="space-y-3">
          <USeparator :label="t('or')" />

          <div class="flex flex-col items-center gap-2 text-sm">
            <div class="text-muted">
              {{ t('already_have_account') }}
              <ULink
                :to="localePath(authLink('account-login'))"
                class="
                  font-medium text-primary
                  hover:underline
                "
              >
                {{ t('login_here') }}
              </ULink>
            </div>

            <div class="text-muted">
              {{ t('prefer_password') }}
              <ULink
                :to="localePath(authLink('account-signup'))"
                class="
                  font-medium text-primary
                  hover:underline
                "
              >
                {{ t('using_password') }}
              </ULink>
            </div>
          </div>
        </div>
      </template>
    </UAuthForm>
  </div>
</template>

<i18n lang="yaml">
el:
  email:
    title: Email
  success:
    title: Επιτυχία
    description: Το κλειδί πρόσβασης δημιουργήθηκε επιτυχώς.
  error:
    title: Σφάλμα εγγραφής
    description: Δεν ήταν δυνατή η εγγραφή με κλειδί πρόσβασης.
  or: ή
  already_have_account: Έχεις ήδη λογαριασμό;
  login_here: Συνδέσου εδώ
  prefer_password: Προτιμάς κωδικό πρόσβασης;
  using_password: Εγγραφή με κωδικό
en:
  email:
    title: Email
  success:
    title: Done
    description: Your passkey was created successfully.
  error:
    title: Sign-up failed
    description: Could not sign up with a passkey.
  or: or
  already_have_account: Already have an account?
  login_here: Sign in here
  prefer_password: Prefer a password?
  using_password: Sign up with password
</i18n>
