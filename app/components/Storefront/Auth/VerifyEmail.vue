<script lang="ts" setup>
const { resendEmailVerificationCode } = useAllAuthAuthentication()
const { t } = useStoreI18n('components/Storefront/Auth/VerifyEmail')
useHead({ title: () => t('title') })
const added = useAddedEmail()

const { addsAddress, code, codeString, hasError, ended, taken, limit, codesUsedUp, schema, onSubmit, startOver } = useVerifyEmail({
  lengthMessage: () => t('validation.code.length'),
  successDescription: () => t('success.description'),
  successIcon: 'i-lucide-circle-check',
})
const localePath = useLocalePath()

const lead = computed(() => {
  if (codesUsedUp.value) return undefined
  if (!addsAddress) return t('lead')
  return added.value ? t('added.lead', { email: added.value }) : t('added.lead_unnamed')
})

const resend = useTemplateRef<{ restart: () => void }>('resend')

const { changing, saving: changeSaving, newEmail, schema: emailSchema, onChange: onChangeEmail } = useVerifyEmailChange({
  addsAddress,
  changed: () => {
    startOver()
    resend.value?.restart()
  },
  messages: {
    required: () => t('validation.email_required'),
    invalid: () => t('validation.email'),
    sent: email => t('changed', { email }),
    limit: () => t('change_limit'),
  },
})
</script>

<template>
  <!-- 5 minutes: Django's ACCOUNT_EMAIL_VERIFICATION_BY_CODE_TIMEOUT is 300 s. -->
  <AuthPanel
    icon="i-lucide-mail-check"
    :title="t('title')"
    :lead="lead"
  >
    <UForm
      :schema="schema"
      :state="{ key: codeString }"
      class="flex flex-col gap-6"
      @error="scrollToFirstFormError"
      @submit="onSubmit"
    >
      <UFormField
        v-if="!codesUsedUp"
        name="key"
        :label="t('key')"
        :ui="{ label: 'sr-only' }"
      >
        <UPinInput
          ref="codeInput"
          v-model="code"
          :length="6"
          type="text"
          otp
          size="xl"
          :aria-label="t('key')"
        />
      </UFormField>

      <AuthStepEnded
        :ended="ended"
        :adding-email="addsAddress"
      />

      <AuthDailyLimit :reached="limit" />

      <AuthEmailTaken
        :taken="taken"
        @change="() => { changing = true }"
      />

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
        v-if="!codesUsedUp"
        :label="t('submit')"
        :disabled="codeString.length !== 6"
        size="lg"
        block
        type="submit"
      />

      <AuthResendCode
        v-if="!limit"
        ref="resend"
        :send="resendEmailVerificationCode"
        :start-over="addsAddress ? 'account-email' : 'account-signup'"
        @limited="limit = $event"
      />

      <p
        v-if="!addsAddress && !codesUsedUp"
        class="text-center text-sm text-muted"
      >
        {{ t('no_code') }}
      </p>

      <p class="text-center text-sm text-muted">
        {{ t('wrong_address') }}
        <UButton
          :label="t('change')"
          color="neutral"
          variant="link"
          size="sm"
          class="px-0 font-semibold text-accent"
          :aria-expanded="changing"
          @click="() => { changing = !changing }"
        />
      </p>
    </UForm>

    <UForm
      v-if="changing"
      :schema="emailSchema"
      :state="{ email: newEmail }"
      class="flex flex-col gap-4"
      @error="scrollToFirstFormError"
      @submit="onChangeEmail"
    >
      <UFormField
        name="email"
        :label="t('new_email')"
      >
        <UInput
          v-model="newEmail"
          type="email"
          autocomplete="email"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UButton
        :label="t('change_submit')"
        :loading="changeSaving"
        color="neutral"
        variant="outline"
        size="lg"
        block
        type="submit"
      />
    </UForm>

    <p
      v-if="addsAddress"
      class="text-center text-sm"
    >
      <UButton
        :label="t('added.back')"
        :to="localePath('account-email')"
        color="neutral"
        variant="link"
        size="sm"
        class="px-0 font-semibold text-accent"
      />
    </p>
  </AuthPanel>
</template>

<i18n lang="yaml">
el:
  title: Επιβεβαίωσε το email σου
  lead: Σου στείλαμε έναν κωδικό. Γράψε τον εδώ μέσα σε 5 λεπτά για να δημιουργηθεί ο λογαριασμός σου. Κράτησε αυτή τη σελίδα ανοιχτή.
  no_code: Δεν ήρθε κωδικός; Διάβασε το email που σου στείλαμε, δες και τα ανεπιθύμητα.
  added:
    lead: Σου στείλαμε έναν κωδικό στο {email}. Γράψε τον μέσα σε 5 λεπτά. Μόλις επιβεβαιωθεί, παίρνει τη θέση του σημερινού email σου και αποσυνδέονται οι άλλες συσκευές σου.
    lead_unnamed: Σου στείλαμε έναν κωδικό στη νέα διεύθυνση. Γράψε τον μέσα σε 5 λεπτά. Μόλις επιβεβαιωθεί, παίρνει τη θέση του σημερινού email σου και αποσυνδέονται οι άλλες συσκευές σου.
    back: Πίσω στις διευθύνσεις email
  key: Κωδικός 6 ψηφίων
  submit: Επιβεβαίωση email
  wrong_address: Λάθος email;
  change: Άλλαξέ το
  new_email: Σωστό email
  change_submit: Αλλαγή και νέα αποστολή
  changed: Σου στείλαμε νέο κωδικό στο {email}.
  change_limit: Δεν μπορείς να αλλάξεις ξανά τη διεύθυνση. Ξεκίνα από την αρχή.
  success:
    description: Το email σου επιβεβαιώθηκε.
  error:
    title: Μη έγκυρος κωδικός
    description: Ο κωδικός δεν είναι σωστός ή έχει λήξει.
  validation:
    email_required: Απαιτείται email
    email: Δώσε ένα έγκυρο email
    code:
      length: Ο κωδικός πρέπει να έχει 6 ψηφία
en:
  title: Confirm your email
  lead: We sent you a code. Enter it here within 5 minutes and your account is created. Keep this page open.
  no_code: No code? Read the email we sent you, and check your spam folder.
  added:
    lead: We sent a code to {email}. Enter it within 5 minutes. Once confirmed, it takes the place of your current email and your other devices are signed out.
    lead_unnamed: We sent a code to your new address. Enter it within 5 minutes. Once confirmed, it takes the place of your current email and your other devices are signed out.
    back: Back to your email addresses
  key: 6-digit code
  submit: Confirm email
  wrong_address: Wrong email?
  change: Change it
  new_email: Correct email
  change_submit: Change and resend
  changed: We sent a new code to {email}.
  change_limit: You can't change the address again. Please start over.
  success:
    description: Your email is confirmed.
  error:
    title: That code is not valid
    description: The code is not right, or it has expired.
  validation:
    email_required: An email is required
    email: Enter a valid email
    code:
      length: The code must be 6 digits
</i18n>
