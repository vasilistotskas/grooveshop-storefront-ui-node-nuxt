<script lang="ts" setup generic="T extends FormSchema, F extends AuthFormField">
import type { AuthFormField, AuthFormProps, FormErrorWithId, FormSchema } from '@nuxt/ui'
import AuthForm from '@nuxt/ui/components/AuthForm.vue'

/**
 * Nuxt UI's sign-in form with the shop's one rule for when it tells what is
 * wrong (`useToldAtThePress`), under the library's own name: the library draws
 * its own form in it, never `UForm`. Its props, events and slots are the
 * library's, passed on as they came.
 */
defineOptions({ inheritAttrs: false })

// Types alone: with no prop of its own, everything reaches the library's form in `$attrs`.
defineProps<{} & /** @vue-ignore */ AuthFormProps<T, F>>()
// Handed on whichever they are: a slot's name is known only as it runs.
const slots = defineSlots<Record<string, (scope: object) => unknown>>()

const auth = useTemplateRef<{ state: Record<string, unknown>, formRef: { errors: FormErrorWithId[] } | null }>('auth')
useToldAtThePress(() => auth.value?.formRef?.errors.length)

/** The library's own state, there once this has mounted (`useKeepTypedInAuthForm`). */
defineExpose({ state: computed(() => auth.value!.state) })
</script>

<template>
  <AuthForm
    ref="auth"
    v-bind="$attrs"
  >
    <template
      v-for="(_, name) in slots"
      :key="name"
      #[name]="scope"
    >
      <slot
        :name="name"
        v-bind="scope"
      />
    </template>
  </AuthForm>
</template>
