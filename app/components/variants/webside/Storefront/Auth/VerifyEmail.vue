<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/VerifyEmail')
useHead({ title: () => t('title') })
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()
const { isMobileOrTablet } = useDevice()
const { resendEmailVerificationCode } = useAllAuthAuthentication()
const added = useAddedEmail()

const { addsAddress, codeString, code, hasError, ended, taken, limit, codesUsedUp, corrections, schema, onSubmit, startOver } = useVerifyEmail({
  lengthMessage: () => t('validation.code.length'),
  successDescription: () => t('success.description'),
  successIcon: 'i-heroicons-check-circle',
})

const { changing, saving: changeSaving, newEmail, schema: emailSchema, onChange: onChangeEmail } = useVerifyEmailChange({
  addsAddress,
  changed: startOver,
  messages: {
    required: () => t('validation.email_required'),
    invalid: () => t('validation.email'),
    sent: email => t('changed', { email }),
    limit: () => t('change_limit'),
  },
})

const description = computed(() => {
  if (!addsAddress) return t('description')
  return added.value ? t('added.description', { email: added.value }) : t('added.description_unnamed')
})

const items = computed(() => [
  {
    to: localePath('index'),
    label: t('breadcrumb.items.index.label'),
    icon: t('breadcrumb.items.index.icon'),
  },
  addsAddress
    ? {
        to: localePath('account-email'),
        label: t('breadcrumb.items.account-email.label'),
        icon: t('breadcrumb.items.account-email.icon'),
      }
    : {
        to: localePath(authLink('account-login')),
        label: t('breadcrumb.items.account-login.label'),
        icon: t('breadcrumb.items.account-login.icon'),
      },
  {
    to: localePath(authLink('account-verify-email')),
    label: t('breadcrumb.items.account-verify-email.label'),
    icon: t('breadcrumb.items.account-verify-email.icon'),
    current: true,
  },
])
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
              <UIcon
                name="i-heroicons-envelope-open" class="size-12 text-primary"
              />
            </div>
            <h1 class="text-2xl font-bold text-highlighted">
              {{ t('title') }}
            </h1>
            <p
              v-if="!codesUsedUp"
              class="mt-2 text-sm text-muted"
            >
              {{ description }}
            </p>
          </div>

          <AuthStepEnded
            :ended="ended"
            :adding-email="addsAddress"
          />

          <AuthDailyLimit :reached="limit" />

          <AuthEmailTaken
            :taken="taken"
            :to="localePath(addsAddress ? 'account-email' : authLink('account-signup'))"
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
            v-if="!codesUsedUp"
            :schema="schema"
            :state="{ key: codeString }"
            class="space-y-6"
            @error="scrollToFirstFormError"
            @submit="onSubmit"
          >
            <UFormField
              name="key"
              :label="t('key')"
              :ui="{
                labelWrapper: 'items-center justify-center gap-2',
              }"
            >
              <div class="flex justify-center">
                <UPinInput
                  ref="codeInput"
                  v-model="code"
                  :length="6"
                  type="text"
                  otp
                  size="xl"
                  placeholder="○"
                  class="gap-2 pt-2"
                  :ui="{ base: 'max-[22.5rem]:w-9' }"
                />
              </div>

              <template #hint>
                <div class="text-center text-xs text-muted">
                  ({{ t('code_hint') }})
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
              icon="i-heroicons-check-circle"
            >
              {{ t('entry') }}
            </UButton>
          </UForm>

          <AuthResendCode
            v-if="!limit"
            :key="`resend-${corrections}`"
            :send="resendEmailVerificationCode"
            :start-over="addsAddress ? 'account-email' : 'account-signup'"
            @limited="limit = $event"
          />

          <div class="text-center text-sm text-muted">
            {{ t('wrong_address') }}
            <UButton
              :label="t('change')"
              :aria-expanded="changing"
              color="neutral"
              variant="link"
              class="p-0 font-semibold text-accent"
              @click="() => { changing = !changing }"
            />
          </div>

          <UForm
            v-if="changing"
            :schema="emailSchema"
            :state="{ email: newEmail }"
            class="space-y-4"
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
                icon="i-heroicons-envelope"
                size="xl"
                class="w-full"
              />
            </UFormField>

            <UButton
              type="submit"
              :label="t('change_submit')"
              :loading="changeSaving"
              block
              color="neutral"
              variant="outline"
              size="lg"
            />
          </UForm>

          <UAlert
            v-if="!codesUsedUp"
            color="info"
            variant="soft"
            icon="i-heroicons-information-circle"
            :description="t('info_text')"
          />
        </div>
      </UPageCard>
    </UContainer>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  title: Επιβεβαίωση Email
  description: Σου στείλαμε έναν κωδικό. Γράψε τον εδώ μέσα σε 5 λεπτά για να δημιουργηθεί ο λογαριασμός σου. Κράτησε αυτή τη σελίδα ανοιχτή.
  key: Κωδικός
  code_hint: Εισάγετε τον 6-ψήφιο κωδικό από το email σας
  info_text: Δεν ήρθε κωδικός; Διάβασε το email που σου στείλαμε, δες και τα ανεπιθύμητα.
  wrong_address: Λάθος email;
  change: Άλλαξέ το
  new_email: Σωστό email
  change_submit: Αλλαγή και νέα αποστολή
  changed: Σου στείλαμε νέο κωδικό στο {email}.
  change_limit: Δεν μπορείς να αλλάξεις ξανά τη διεύθυνση. Ξεκίνα από την αρχή.
  added:
    description: Σου στείλαμε έναν κωδικό στο {email}. Γράψε τον μέσα σε 5 λεπτά. Μόλις επιβεβαιωθεί, παίρνει τη θέση του σημερινού email σου και αποσυνδέονται οι άλλες συσκευές σου.
    description_unnamed: Σου στείλαμε έναν κωδικό στη νέα διεύθυνση. Γράψε τον μέσα σε 5 λεπτά. Μόλις επιβεβαιωθεί, παίρνει τη θέση του σημερινού email σου και αποσυνδέονται οι άλλες συσκευές σου.
  success:
    description: Το email σας επιβεβαιώθηκε επιτυχώς!
  error:
    title: Μη έγκυρος κωδικός
    description: Ο κωδικός που εισαγάγατε δεν είναι έγκυρος ή έχει λήξει.
  validation:
    email_required: Απαιτείται email
    email: Δώσε ένα έγκυρο email
    code:
      length: Ο κωδικός πρέπει να έχει 6 ψηφία
  breadcrumb:
    items:
      account-email:
        label: Email
        icon: i-heroicons-envelope
      account-login:
        label: Σύνδεση
        icon: i-heroicons-arrow-right-on-rectangle
      account-verify-email:
        label: Επιβεβαίωση
        icon: i-heroicons-envelope-open
en:
  title: Confirm Email
  description: We sent you a code. Enter it here within 5 minutes and your account is created. Keep this page open.
  key: Code
  code_hint: Enter the 6-digit code from your email
  info_text: No code? Read the email we sent you, and check your spam folder.
  wrong_address: Wrong email?
  change: Change it
  new_email: Correct email
  change_submit: Change and resend
  changed: We sent a new code to {email}.
  change_limit: You can't change the address again. Please start over.
  added:
    description: We sent a code to {email}. Enter it within 5 minutes. Once confirmed, it takes the place of your current email and your other devices are signed out.
    description_unnamed: We sent a code to your new address. Enter it within 5 minutes. Once confirmed, it takes the place of your current email and your other devices are signed out.
  success:
    description: Your email has been confirmed successfully!
  error:
    title: That code is not valid
    description: The code you entered is not valid or has expired.
  validation:
    email_required: An email is required
    email: Enter a valid email
    code:
      length: The code must be 6 digits
  breadcrumb:
    items:
      account-email:
        label: Email
        icon: i-heroicons-envelope
      account-login:
        label: Sign in
        icon: i-heroicons-arrow-right-on-rectangle
      account-verify-email:
        label: Confirm
        icon: i-heroicons-envelope-open
</i18n>
