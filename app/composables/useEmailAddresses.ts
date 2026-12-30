import * as z from 'zod'

/**
 * The shopper's email addresses and what can be done to them: add one,
 * resend its verification, make it the primary, remove it. Every change is
 * allauth's (`useAllAuthAccount`), and the list is read back from it
 * afterwards. Shared by every drawing of the section
 * (`Account/EmailManage` and the tenants' own).
 *
 * Django verifies by a code (`ACCOUNT_EMAIL_VERIFICATION_BY_CODE_ENABLED`),
 * so adding or resending goes on to the code page (`useVerifyEmail`), which
 * comes back here; `enterCode` opens it for a code already mailed. An added
 * address takes the old one's place once verified (`ACCOUNT_CHANGE_EMAIL`).
 *
 * One change at a time: `busy` names the one in flight (`add`,
 * `resend:<email>`, ...), so a drawing can disable its actions. Each
 * action reports whether it went through, after toasting `messages()`
 * (the drawing's own words); a failure is allauth's, through
 * `handleAllAuthClientError`. Call it where `await` is allowed, first in
 * the setup, as it reads the list before returning.
 */
export async function useEmailAddresses(options: {
  messages: () => { added: string, resent: string, resendRefused: string, madePrimary: string, removed: string }
}) {
  const {
    getEmailAddresses,
    addEmailAddress,
    requestEmailVerification,
    removeEmailAddress,
    changePrimaryEmailAddress,
  } = useAllAuthAccount()
  const toast = useToast()
  const authStore = useAuthStore()
  const { t } = useNuxtApp().$i18n
  const localePath = useLocalePath()
  const added = useAddedEmail()
  const askedByShopper = useSameShopper()
  const { resend: resendPushSubscription } = useWebPush()

  const busy = ref<string | null>(null)

  const schema = z.object({
    email: z.email({
      error: issue => issue.input === undefined ? t('validation.required') : t('validation.email.valid'),
    }),
  })

  async function run(key: string, request: () => Promise<unknown>, done: () => string) {
    busy.value = key
    try {
      await request()
      await refresh()
      toast.add({ title: done(), color: 'success' })
      return true
    }
    catch (error) {
      handleAllAuthClientError(error)
      return false
    }
    finally {
      busy.value = null
    }
  }

  /**
   * The page that takes the code allauth mailed, for the row of `email`. It
   * names an address only when this tab asked that one's code: a saved row
   * can sit unverified beside a pending address, and one code is pending.
   */
  async function enterCode(email: string) {
    if (added.value !== email.toLowerCase()) added.value = ''
    await navigateTo(localePath('account-verify-email'))
  }

  async function add(email: string) {
    const sameShopper = askedByShopper()
    const done = await run('add', () => addEmailAddress({ email }), () => options.messages().added)
    if (done && sameShopper()) {
      added.value = email
      await enterCode(email)
    }
    return done
  }

  // Resending changes nothing in the list, so it is not read back. Django
  // refuses it once the resends are spent (403) and, for half a minute after
  // a code, with a 429, which is also the limit on the email addresses
  // themselves. Where the address has a code pending (a 403, or one this tab
  // asked for), the mailed code still works: the shopper goes on to enter it.
  async function resend(email: string) {
    const sameShopper = askedByShopper()
    busy.value = `resend:${email}`
    try {
      await requestEmailVerification({ email })
      toast.add({ title: options.messages().resent, color: 'success' })
    }
    catch (error) {
      if (!isForbiddenClientError(error) && !(isRateLimitedClientError(error) && added.value === email.toLowerCase())) {
        handleAllAuthClientError(error)
        return false
      }
      toast.add({ title: options.messages().resendRefused, color: 'warning' })
    }
    finally {
      busy.value = null
    }
    if (!sameShopper()) return false
    added.value = email
    await enterCode(email)
    return true
  }

  // The account's email changes with it, so the session's user is read again,
  // and Django has removed every device from the account's notices.
  async function makePrimary(email: string) {
    const done = await run(`primary:${email}`, () => changePrimaryEmailAddress({ email, primary: true }), () => options.messages().madePrimary)
    if (done) {
      void resendPushSubscription()
      await authStore.setupSession()
    }
    return done
  }
  async function remove(email: string) {
    const done = await run(`remove:${email}`, () => removeEmailAddress({ email }), () => options.messages().removed)
    if (done && added.value === email.toLowerCase()) added.value = ''
    return done
  }

  const { data: addresses, refresh } = await useAsyncData('emailAddresses', () => getEmailAddresses())
  const rows = computed(() => addresses.value?.data ?? [])
  // Whether a row offers "Make primary", which signs the other devices out.
  const canMakePrimary = computed(() => rows.value.some(row => row.verified && !row.primary))

  return { rows, canMakePrimary, busy, schema, add, resend, enterCode, makePrimary, remove }
}
