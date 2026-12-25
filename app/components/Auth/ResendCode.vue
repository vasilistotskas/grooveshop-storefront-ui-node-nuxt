<script lang="ts" setup>
/**
 * "Didn't get it? Send the code again", for the pages that wait on an
 * emailed code.
 *
 * The countdown is the store's published cooldown
 * (`TenantConfig.codeResendCooldownSeconds`), started when the page opens
 * because a code has just been sent. A tenant that publishes none gets no
 * timer but keeps the action: Django is the one that refuses a resend, so
 * hiding the way to ask would only strand the shopper whose mail did not
 * arrive. A 429 asks them to wait; a 409 means there is no code left to
 * send, so they go back to the step that issues one. A daily limit of the
 * address is the page's to show (`limited`).
 *
 * The button is never `disabled` (nor `loading`, which disables it): that
 * drops keyboard focus to the page the moment it is pressed. It is
 * `aria-disabled` and ignores the click instead, and a polite live region
 * says once, when the wait is over, that a new code can be asked for —
 * never on every tick.
 */
const props = defineProps<{
  /** Asks the API for the code again. */
  send: () => Promise<unknown>
  /** The step that issues a first code, for when nothing can be resent. */
  startOver: 'account-login-code' | 'account-signup' | 'account-reauthenticate-code' | 'account-email'
}>()

const emit = defineEmits<{ sent: [], limited: [limit: DailyLimit] }>()

const { t } = useStoreI18n('components/Auth/ResendCode')
const toast = useToast()
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()
const tenantStore = useTenantStore()

const cooldown = computed(() => tenantStore.codeResendCooldownSeconds ?? 0)
const ready = ref(false)
const { remaining, start } = useWaitCountdown(cooldown.value, {
  onComplete: () => { ready.value = true },
})

const sending = ref(false)

const locked = computed(() => remaining.value > 0 || sending.value)

/** Starts the wait again, for a code sent by something other than this button. */
function restart() {
  ready.value = false
  if (cooldown.value > 0) start(cooldown.value)
}

// A re-authentication page is no sign-in page: its way back carries the
// destination the shopper came with in `next`, as its other links do. The
// email addresses are an account page, with no destination to carry.
function startOverLink() {
  if (props.startOver === 'account-email') return { name: props.startOver }
  if (props.startOver !== 'account-reauthenticate-code') return authLink(props.startOver)
  const next = returnPath(useRoute().query.next)
  return { name: props.startOver, query: next ? { next } : undefined }
}

async function onResend() {
  if (locked.value) return
  sending.value = true
  try {
    await props.send()
    toast.add({
      title: t('sent'),
      color: 'success',
      icon: 'i-lucide-circle-check',
    })
    restart()
    emit('sent')
  }
  catch (error) {
    if (isConflictClientError(error)) {
      toast.add({ title: t(props.startOver === 'account-email' ? 'start_over_email' : 'start_over'), color: 'warning' })
      await navigateTo(localePath(startOverLink()))
      return
    }
    const limit = dailyLimitOf(error)
    if (limit) {
      emit('limited', limit)
      return
    }
    if (isRateLimitedClientError(error)) {
      toast.add({ title: t('wait'), color: 'warning' })
      restart()
      return
    }
    handleAllAuthClientError(error)
  }
  finally {
    sending.value = false
  }
}

onMounted(restart)

defineExpose({ restart })
</script>

<template>
  <div class="text-center text-sm text-muted">
    <p class="flex flex-wrap items-center justify-center gap-x-1">
      {{ t('no_code') }}
      <UButton
        :label="remaining > 0 ? t('resend_in', { time: formatCountdown(remaining) }) : t('resend')"
        :icon="sending ? 'i-lucide-loader-circle' : undefined"
        :ui="{ leadingIcon: sending ? 'animate-spin' : '' }"
        :aria-disabled="locked"
        :aria-busy="sending"
        color="neutral"
        variant="link"
        size="sm"
        class="px-0 font-semibold text-accent"
        :class="{ 'cursor-not-allowed opacity-75': locked }"
        @click="onResend"
      />
    </p>
    <span
      role="status"
      class="sr-only"
    >
      {{ ready ? t('ready') : '' }}
    </span>
  </div>
</template>

<i18n lang="yaml">
el:
  no_code: Δεν τον έλαβες;
  resend: Στείλε τον ξανά
  resend_in: Νέα αποστολή σε {time}
  ready: Μπορείς να ζητήσεις νέο κωδικό.
  sent: Σου στείλαμε νέο κωδικό.
  wait: Περίμενε λίγο πριν ζητήσεις νέο κωδικό.
  start_over: Δεν μπορούμε να στείλουμε άλλον κωδικό. Ξεκίνα από την αρχή.
  start_over_email: Δεν μπορούμε να στείλουμε άλλον κωδικό. Άλλαξε ξανά το email σου.
en:
  no_code: Didn't get it?
  resend: Send it again
  resend_in: Send again in {time}
  ready: You can ask for a new code now.
  sent: We sent you a new code.
  wait: Please wait a moment before asking for another code.
  start_over: We can't send another code. Please start over.
  start_over_email: We can't send another code. Change your email again.
</i18n>
