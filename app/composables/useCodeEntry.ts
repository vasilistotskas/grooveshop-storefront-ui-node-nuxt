/**
 * How long the typing rests before a code corrected while the refused one was
 * on its way is sent: longer than the gap between two keys of someone typing
 * over it.
 */
const SETTLE_MS = 1000

/**
 * The one way a code typed into pin boxes (`UPinInput`), or into a recovery
 * code's one field, is sent: every code page goes through it.
 *
 * - A code is sent only with all `length` characters in, one at a time:
 *   `submitting` lasts until `send` is done, the navigation after it included.
 *   With `sendWhenFilled` the last character sends it by itself.
 * - `send` resolves `true` for a wrong code (`isWrongCodeClientError`), never
 *   for a try allauth turned away without reading it. The boxes are then
 *   emptied and the cursor put back in the first one, so the next code is typed
 *   from the start: typing over a full box made a whole new code with every
 *   key, and allauth counts each try (three end a mailed code). `hasError` says
 *   so.
 * - A wrong `mailed` code is never sent again. An authenticator's code refused
 *   for being early is right seconds later, so it is.
 * - A code corrected while the wrong one was on its way is kept, and with
 *   `sendWhenFilled` sent once the typing rests (`SETTLE_MS`): sent at once,
 *   a half-typed one would spend a try.
 *
 * `forget` is for another code asked for on the same page, with nothing to do
 * with the ones refused before it.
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
  /** A code allauth mailed, good until it is used or expires. */
  mailed: boolean
}) {
  const { t } = useNuxtApp().$i18n
  const toast = useToast()
  // A `UPinInput` has its boxes, a `UInput` its one field.
  const input = useTemplateRef<{ inputsRef?: { $el: HTMLInputElement }[], inputRef?: HTMLInputElement }>('codeInput')

  const submitting = ref(false)
  const hasError = ref(false)
  const wrong = new Set<string>()
  // Set while a corrected code waits for the typing to rest.
  let settling: ReturnType<typeof setTimeout> | undefined
  // Set once the page is left: an answer that arrives after it sends nothing.
  let left = false

  function stopSettling(): void {
    clearTimeout(settling)
    settling = undefined
  }

  function settle(): void {
    stopSettling()
    settling = setTimeout(() => {
      settling = undefined
      submit()
    }, SETTLE_MS)
  }

  async function startOver(): Promise<void> {
    options.clear()
    await nextTick()
    const first = input.value?.inputsRef?.[0]?.$el ?? input.value?.inputRef
    first?.focus()
  }

  async function submit(): Promise<void> {
    const code = options.value()
    if (submitting.value || code.length !== toValue(options.length)) return
    stopSettling()
    if (wrong.has(code)) {
      hasError.value = true
      toast.add({ title: t('validation.api.incorrect_code'), color: 'error' })
      await startOver()
      return
    }

    submitting.value = true
    hasError.value = false
    let wasWrong: boolean
    try {
      wasWrong = await options.send(code)
    }
    finally {
      submitting.value = false
    }
    if (!wasWrong || left) return

    if (options.mailed) wrong.add(code)
    hasError.value = true
    if (options.value() === code) await startOver()
    else if (options.sendWhenFilled) settle()
  }

  function forget(): void {
    stopSettling()
    wrong.clear()
    hasError.value = false
    options.clear()
  }

  if (options.sendWhenFilled) {
    watch(options.value, (code) => {
      // What changes while a code is on its way is seen to when it is answered.
      if (submitting.value) return
      if (settling !== undefined) settle()
      else if (code.length === toValue(options.length)) submit()
    })
  }
  onScopeDispose(() => {
    left = true
    stopSettling()
  })

  return { submitting, hasError, submit, forget }
}
