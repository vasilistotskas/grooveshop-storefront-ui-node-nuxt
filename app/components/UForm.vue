<script lang="ts" setup generic="S extends FormSchema, T extends boolean = true, N extends boolean = false">
import type { FormError, FormErrorEvent, FormErrorWithId, FormProps, FormSchema, FormSlots } from '@nuxt/ui'
import Form from '@nuxt/ui/components/Form.vue'

/**
 * Nuxt UI's form with the shop's one rule for when it tells what is wrong
 * (`useToldAtThePress`), under the library's own name. Its props, events and
 * slots are the library's, passed on as they came.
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
  $el: HTMLElement
}
const form = useTemplateRef<FormApi>('form')

useToldAtThePress(() => form.value)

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
