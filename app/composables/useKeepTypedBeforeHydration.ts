/** The field types a visitor types text into. */
const TYPED_FIELDS = new Set(['text', 'email', 'search', 'tel', 'url', 'number', 'password', 'textarea'])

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
 * Call it in setup before any `await`, with the reactive object the
 * form's inputs are bound to. `onKept` is told what was kept, by field name,
 * once the component is mounted, for a form that acts on a field's `change`:
 * the browser fired that one before anything listened, and it does not come
 * again. Read what the field holds from `state`: it may have moved on.
 */
export function useKeepTypedBeforeHydration(
  state: Record<string, unknown>,
  onKept?: (kept: Readonly<Record<string, string>>) => void,
): void {
  const instance = getCurrentInstance()
  let typed: Array<[string, string]> = []

  onBeforeMount(() => {
    const root = instance?.vnode.el
    if (!(root instanceof Element)) return
    typed = [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[name], textarea[name]')]
      .filter(field => TYPED_FIELDS.has(field.type) && field.name in state && field.value !== field.defaultValue)
      .map(field => [field.name, field.value])
  })

  onHydrated(() => {
    for (const [name, value] of typed) state[name] = value
  })

  // The tick puts it after the write above: a component mounted at once is
  // mounted before that.
  onMounted(() => nextTick(() => {
    if (typed.length) onKept?.(Object.fromEntries(typed))
  }))
}
