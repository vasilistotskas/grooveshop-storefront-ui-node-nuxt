import { injectThemeContext, provideThemeContext } from '#ui/composables/useComponentProps'

/**
 * The shop's one rule for when a form tells what is wrong: at the press of its
 * button and, from then on, as it is typed. Never as a field is left: a press
 * on the button leaves the field, and the line that came or went would move the
 * button away under the finger, so the browser would send no press.
 *
 * For the two components that take the place of Nuxt UI's forms by their name
 * (`UForm`, `UAuthForm`: an app's own component goes before a module's), so
 * every form follows it and none can miss it. `errors` is how many the form
 * shows, whoever found them: a press, a step's own check, or the server.
 *
 * Given as `UTheme` gives defaults to what it holds, without `UTheme`: that one
 * draws a fragment, and a form that is a component's root must be its element
 * (`useKeepTypedBeforeHydration` reads the fields under it). A form that sets
 * `validate-on` itself keeps what it sets.
 */
export function useToldAtThePress(errors: () => number | undefined): void {
  const told = ref(false)
  watch(errors, (count) => {
    if (count) told.value = true
  })

  const around = injectThemeContext()
  provideThemeContext({
    defaults: computed(() => ({
      ...around.defaults.value,
      // Without the library's wait of 0.3 s: a line that goes so long after the last letter would go under a quick press.
      form: { ...around.defaults.value.form, validateOn: told.value ? ['input', 'change'] : [], validateOnInputDelay: 0 },
      // What is typed is checked at once, not only in a field that was left before.
      formField: { ...around.defaults.value.formField, eagerValidation: told.value },
    })),
  })
}
