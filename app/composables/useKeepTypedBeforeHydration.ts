/** The field types a visitor types text into. */
const TYPED_FIELDS = new Set(['text', 'email', 'search', 'tel', 'url', 'number', 'password', 'textarea', 'date', 'time'])

/**
 * Keeps what a visitor typed into a server-rendered text field before the
 * component drawing it hydrated.
 *
 * A lazily hydrated component (a builder section under `hydrateOnVisible`,
 * a `Lazy…` element with `hydrate-on-visible`) is live HTML for a while
 * before Vue takes it over, as is a whole page until its scripts have run and
 * its setup's `await`s have answered, and a visitor can type into its fields,
 * or their browser fill them. When it hydrates, Vue patches every `<input>`'s `value` from the vnode (its
 * hydration force-patches `value` on inputs), so a field bound with
 * `:value`, as Nuxt UI's `UInput` binds it, is emptied back to the
 * model's empty string, and what was typed into a `UTextarea` never reaches
 * the model. Vue's own `v-model` keeps typed text only on a
 * plain `text` input or a textarea, and only for `v-model` itself.
 *
 * So, just before the component's tree hydrates (`onBeforeMount`, when
 * its root is the server's element), every text field inside it whose
 * `name` is a key of `state` and whose value differs from the one the
 * server rendered is read; as soon as it has hydrated (`onHydrated`, before
 * anything more can be typed) those values are written into `state`, which
 * draws them back. Writing after
 * hydration, as Vue's `v-model` does, keeps the hydration itself free of a
 * mismatch: an input's is checked against its `value` attribute, which
 * typing does not change. (A textarea has none, so Vue's development build
 * reports its typed text as one; production checks neither.) A component mounted in the browser has no
 * server element and keeps nothing.
 *
 * A pin input (`UPinInput` with a `name`) is bound to an array in `state`,
 * one character per box: what was typed in its boxes, all in the first one
 * included (an autofilled code), is spread over them. What was typed in a
 * number input (`UInputNumber`) is put back in it and committed there, so
 * the input reads it as it reads any typing: by its own locale's grouping and
 * decimal marks, within its limits.
 *
 * Call it in setup before any `await`, with the reactive object the
 * form's inputs are bound to. `onKept` is told what was kept, by field name, as
 * soon as it is in `state`, for a form that acts on a field's `change`: the
 * browser fired that one before anything listened, and it does not come again.
 * It can run before the component has mounted, so it uses no template ref.
 */
export function useKeepTypedBeforeHydration(
  state: Record<string, unknown>,
  onKept?: (kept: Readonly<Record<string, string>>) => void,
): void {
  const instance = getCurrentInstance()
  let typed: Array<[string, string | string[]]> = []
  const typedNumbers: Array<[HTMLInputElement, string]> = []

  onBeforeMount(() => {
    const root = instance?.vnode.el
    if (!(root instanceof Element)) return
    typed = [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[name], textarea[name]')]
      .filter(field => field.name in state)
      .flatMap((field): Array<[string, string | string[]]> => {
        // Pin and number inputs name a hidden field: what is typed goes in
        // the fields beside it.
        // A date field's segments are spin buttons too, but not inputs.
        const spinner = [...field.parentElement!.children].find((child): child is HTMLInputElement => child instanceof HTMLInputElement && child.getAttribute('role') === 'spinbutton')
        if (spinner) {
          if (spinner.value && spinner.value !== spinner.defaultValue) typedNumbers.push([spinner, spinner.value])
          return []
        }
        if (Array.isArray(state[field.name])) {
          const boxes = [...field.parentElement!.querySelectorAll<HTMLInputElement>('input:not([name])')]
          const characters = [...boxes.map(box => box.value).join('')].slice(0, boxes.length)
          return characters.length ? [[field.name, characters]] : []
        }
        return TYPED_FIELDS.has(field.type) && field.value !== field.defaultValue ? [[field.name, field.value]] : []
      })
  })

  onHydrated(() => {
    for (const [name, value] of typed) state[name] = value
    // Hydration drew the model's text over what was typed: put it back and
    // commit it as Enter does, which the input parses with its own locale.
    for (const [input, value] of typedNumbers) {
      input.value = value
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    }
    const texts = typed.filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    if (texts.length) onKept?.(Object.fromEntries(texts))
  })
}
