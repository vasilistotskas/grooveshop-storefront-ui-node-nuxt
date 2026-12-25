import * as z from 'zod'
import type { FormSubmitEvent } from '#ui/types'

/**
 * "Wrong email? Change it" on the page that waits for an emailed code
 * (`Storefront/Auth/VerifyEmail` and the tenants' own): points the pending
 * verification at a corrected address, which gets a code of its own. A sign-up
 * may be corrected a few times; past them allauth answers 409.
 *
 * `addsAddress` is `useVerifyEmail`'s: signed in, it is the address being
 * added; signed out, the one a sign-in would start again with. `changed` runs
 * once the new code is on its way, to clear what the old one left on the page.
 * `messages` are the drawing's own words.
 */
export function useVerifyEmailChange(options: {
  addsAddress: boolean
  changed: () => void
  messages: {
    required: () => string
    invalid: () => string
    sent: (email: string) => string
    limit: () => string
  }
}) {
  const { addEmailAddress } = useAllAuthAccount()
  const toast = useToast()
  const address = useAuthAddress()
  const added = useAddedEmail()
  const askedByShopper = useSameShopper()

  const changing = ref(false)
  const saving = ref(false)
  const newEmail = ref('')

  const schema = z.object({
    email: z.string()
      .min(1, options.messages.required())
      .email(options.messages.invalid()),
  })

  async function onChange(event: FormSubmitEvent<z.output<typeof schema>>): Promise<void> {
    const sameShopper = askedByShopper()
    try {
      saving.value = true
      await addEmailAddress({ email: event.data.email })
      if (!sameShopper()) return
      ;(options.addsAddress ? added : address).value = event.data.email
      toast.add({
        title: options.messages.sent(event.data.email),
        color: 'success',
        icon: 'i-lucide-circle-check',
      })
      changing.value = false
      newEmail.value = ''
      options.changed()
    }
    catch (error) {
      if (isConflictClientError(error)) {
        toast.add({ title: options.messages.limit(), color: 'warning' })
        return
      }
      handleAllAuthClientError(error)
    }
    finally {
      saving.value = false
    }
  }

  return { changing, saving, newEmail, schema, onChange }
}
