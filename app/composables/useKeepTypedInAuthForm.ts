/**
 * `useKeepTypedBeforeHydration` for Nuxt UI's `UAuthForm`, which holds its
 * own state (`state`, exposed on its template ref) rather than one the page
 * passes in. `names` are its text fields; what was typed in them is put in
 * the form's state once the ref is set, which can be after the hydration
 * that read it. Call it in setup.
 */
export function useKeepTypedInAuthForm(
  form: Readonly<Ref<{ state: object } | null | undefined>>,
  names: readonly string[],
): void {
  const typed = reactive<Record<string, string>>(Object.fromEntries(names.map(name => [name, ''])))
  useKeepTypedBeforeHydration(typed)

  watch([() => form.value, typed], ([instance]) => {
    if (!instance) return
    for (const [name, value] of Object.entries(typed)) {
      if (value) Reflect.set(instance.state, name, value)
    }
  })
}
