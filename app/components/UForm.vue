<script lang="ts" setup generic="S extends FormSchema, T extends boolean = true, N extends boolean = false">
import type { FormError, FormErrorEvent, FormErrorWithId, FormProps, FormSchema, FormSlots } from '@nuxt/ui'
import Form from '@nuxt/ui/components/Form.vue'
import { injectThemeContext, provideThemeContext } from '@nuxt/ui/composables/useComponentProps'

/**
 * Nuxt UI's form with the shop's one rule for telling what is wrong: at the
 * press of the button and, from then on, as it is typed. Never as a field is
 * left: a press on the button leaves the field, and the line that came or went
 * would move the button away under the finger, so the browser would send no
 * press.
 *
 * It takes the place of the library's component by its name (an app's own
 * component goes before a module's), so every `<UForm>` follows the rule and
 * none can miss it. Its props, events and slots are the library's, passed on
 * as they came; a form that sets `validate-on` itself keeps what it sets.
 */
defineOptions({ inheritAttrs: false })

// Types alone: with no prop of its own, everything reaches the library's form in `$attrs`.
defineProps<{} & /** @vue-ignore */ (FormProps<S, T, N> & { onError?: (event: FormErrorEvent) => unknown })>()
defineSlots<FormSlots>()

/** What the shop's forms are driven with from code. */
interface FormApi {
  validate: (options?: { name?: string | string[], silent?: boolean }) => Promise<unknown>
  setErrors: (errors: FormError[], name?: string | RegExp) => void
  getErrors: (name?: string | RegExp) => FormErrorWithId[]
  errors: FormErrorWithId[]
}
const form = useTemplateRef<FormApi>('form')

/** Whether something was found wrong: by a press, by a step's own check, or by the server. */
const told = ref(false)
watch(() => form.value?.errors.length, (count) => {
  if (count) told.value = true
})

// As `UTheme` gives defaults to what it holds, without `UTheme`: that one draws a fragment, and a form that is a
// component's root must be its element (`useKeepTypedBeforeHydration` reads the fields under it).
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

defineExpose({
  validate: async (...options: Parameters<FormApi['validate']>) => form.value?.validate(...options),
  setErrors: (...options: Parameters<FormApi['setErrors']>) => form.value?.setErrors(...options),
  getErrors: (...options: Parameters<FormApi['getErrors']>) => form.value?.getErrors(...options) ?? [],
})
</script>

<template>
  <Form
    ref="form"
    v-bind="$attrs"
  >
    <template #default="scope">
      <slot v-bind="scope" />
    </template>
  </Form>
</template>
