import type { FormErrorWithId } from '@nuxt/ui'
import { injectThemeContext, provideThemeContext } from '#ui/composables/useComponentProps'

/** What the rule reads and asks of Nuxt UI's form. */
interface ToldForm {
  $el: HTMLElement
  errors: FormErrorWithId[]
  validate: (options: { name: string[], silent: true }) => Promise<unknown>
}

/**
 * The shop's one rule for when a form tells what is wrong: at the press of its
 * button and, from then on, as it is typed. Never as a field is left: a press
 * on the button leaves the field, and the line that came or went would move the
 * button away under the finger, so the browser would send no press.
 *
 * A number field gives its number only when it is left, so what a field says
 * while a press is on is checked once it is let go of (`useAfterPress`).
 *
 * For the two components that take the place of Nuxt UI's forms by their name
 * (`UForm`, `UAuthForm`: an app's own component goes before a module's), so
 * every form follows it and none can miss it. Whoever finds the first error
 * starts it: a press, a step's own check, or the server.
 *
 * Given as `UTheme` gives defaults to what it holds, without `UTheme`: that one
 * draws a fragment, and a form that is a component's root must be its element
 * (`useKeepTypedBeforeHydration` reads the fields under it).
 */
export function useToldAtThePress(form: () => ToldForm | null | undefined): void {
  const told = ref(false)
  watch(() => form()?.errors.length, (count) => {
    if (count) told.value = true
  })

  const { pressing, afterPress } = useAfterPress()
  const held = new Set<string>()
  function checkHeld() {
    const name = [...held]
    held.clear()
    if (name.length > 0) void form()?.validate({ name, silent: true })
  }
  // A sign-in form has none for as long as it has no fields.
  watch(form, (drawn, _before, onCleanup) => {
    if (!drawn) return
    // The library's own bus, by the name it gives it: the fields tell the form there what happened to them.
    onCleanup(useEventBus<{ type: string, name?: string }>(`form-${drawn.$el.id}`).on(({ type, name }) => {
      if (!told.value || !pressing.value || !name || (type !== 'input' && type !== 'change')) return
      held.add(name)
      if (held.size === 1) afterPress(checkHeld)
    }))
  }, { flush: 'post' })

  const around = injectThemeContext()
  provideThemeContext({
    defaults: computed(() => ({
      ...around.defaults.value,
      // Without the library's wait of 0.3 s: a line that goes so long after the last letter would go under a quick press.
      form: { ...around.defaults.value.form, validateOn: told.value && !pressing.value ? ['input', 'change'] : [], validateOnInputDelay: 0 },
      // What is typed is checked at once, not only in a field that was left before.
      formField: { ...around.defaults.value.formField, eagerValidation: told.value },
    })),
  })
}
