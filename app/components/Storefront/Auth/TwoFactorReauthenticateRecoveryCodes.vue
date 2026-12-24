<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/Auth/TwoFactorReauthenticateRecoveryCodes')

useHead({ title: () => t('title') })

await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED)

const recoveryCode = ref('')
useKeepTypedBeforeHydration(reactive({ code: recoveryCode }))

// Recovery codes are 8 digits (allauth MFA_RECOVERY_CODE_DIGITS default).
// The field has no `maxlength`: a pasted code's spaces would push digits off it.
const typed = computed(() => recoveryCode.value.replace(/\s/g, ''))
const { submitting, submit: onSubmit } = useCodeEntry({
  value: () => typed.value,
  clear: () => { recoveryCode.value = '' },
  length: 8,
  send: useCodeReauthentication(() => ({
    title: t('success'),
    color: 'success',
    icon: 'i-lucide-circle-check',
  })),
  sendWhenFilled: false,
  mailed: false,
})
</script>

<template>
  <AuthPanel
    icon="i-lucide-shield-check"
    :title="t('title')"
    :lead="t('lead')"
  >
    <Account2FaReauthenticateFlow>
      <form
        class="flex flex-col gap-4"
        @submit.prevent="onSubmit"
      >
        <UFormField
          :label="t('code')"
          name="code"
          required
        >
          <UInput
            ref="codeInput"
            v-model="recoveryCode"
            icon="i-lucide-life-buoy"
            autocomplete="one-time-code"
            inputmode="numeric"
            class="w-full"
          />
        </UFormField>
        <UButton
          :label="t('submit')"
          :loading="submitting"
          :disabled="typed.length !== 8"
          size="lg"
          block
          type="submit"
        />
      </form>
    </Account2FaReauthenticateFlow>
  </AuthPanel>
</template>

<i18n lang="yaml">
el:
  title: Επιβεβαίωσε ότι είσαι εσύ
  lead: Πας να αλλάξεις μια ρύθμιση ασφαλείας. Γράψε έναν από τους κωδικούς ανάκτησης — κάθε κωδικός δουλεύει μία φορά.
  code: Κωδικός ανάκτησης
  submit: Επιβεβαίωση
  success: Επιβεβαιώθηκε
en:
  title: Confirm it is you
  lead: You are about to change a security setting. Enter one of your recovery codes — each works once.
  code: Recovery code
  submit: Confirm
  success: Confirmed
</i18n>
