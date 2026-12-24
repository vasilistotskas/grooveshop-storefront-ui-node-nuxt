/**
 * The one way a code typed into pin boxes (`UPinInput`), or into a recovery
 * code's one field, is sent: every code page goes through it.
 *
 * - A code is sent only with all `length` characters in, one at a time:
 *   `submitting` lasts until `send` is done, the navigation after it included.
 *   With `sendWhenFilled` the last character sends it by itself.
 * - `send` resolves `true` for a code allauth refused. The boxes are then
 *   emptied and the cursor put back in the first one, so the next code is typed
 *   from the start: typing over a full box made a whole new code with every
 *   key, and allauth counts each try (three end a mailed code). `hasError` says
 *   so, and the refused code is never sent again.
 * - A code corrected while the refused one was on its way is sent then.
 *
 * The component marks its input `ref="codeInput"`.
 */
export function useCodeEntry(options: {
  /** What is typed. */
  value: () => string
  /** Empties the input. */
  clear: () => void
  length: MaybeRefOrGetter<number>
  send: (code: string) => Promise<boolean>
  sendWhenFilled: boolean
}) {
  const { t } = useNuxtApp().$i18n
  const toast = useToast()
  // A `UPinInput` has its boxes, a `UInput` its one field.
  const input = useTemplateRef<{ inputsRef?: { $el: HTMLInputElement }[], inputRef?: HTMLInputElement }>('codeInput')

  const submitting = ref(false)
  const hasError = ref(false)
  const refused = new Set<string>()

  async function startOver(): Promise<void> {
    options.clear()
    await nextTick()
    const first = input.value?.inputsRef?.[0]?.$el ?? input.value?.inputRef
    first?.focus()
  }

  async function submit(): Promise<void> {
    const code = options.value()
    if (submitting.value || code.length !== toValue(options.length)) return
    if (refused.has(code)) {
      hasError.value = true
      toast.add({ title: t('validation.api.incorrect_code'), color: 'error' })
      await startOver()
      return
    }

    submitting.value = true
    hasError.value = false
    let wasRefused: boolean
    try {
      wasRefused = await options.send(code)
    }
    finally {
      submitting.value = false
    }
    if (!wasRefused) return

    refused.add(code)
    hasError.value = true
    if (options.value() === code) await startOver()
    // Corrected while it was on its way, and turned away by `submitting` then.
    else await submit()
  }

  if (options.sendWhenFilled) {
    watch(options.value, (code) => {
      if (code.length === toValue(options.length)) submit()
    })
  }

  return { submitting, hasError, submit }
}
