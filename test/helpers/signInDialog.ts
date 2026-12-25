import { computed, defineComponent, h } from 'vue'

/**
 * A stand-in for a design's sign-in dialog (`Account/Login/FormModal`): it
 * takes the same `v-model` and closes itself through the same
 * `useCloseOnSignIn` once the session arrives, which is the behaviour a
 * caller's flow has to work with. Its form is not drawn. A click on it is
 * the shopper closing the dialog without signing in.
 *
 * `useCloseOnSignIn` is an auto-import of the app: the stand-in is built
 * where a spec mocks the dialog's module, inside the Nuxt environment.
 */
export function signInDialog(marker: string) {
  return {
    // As a compiled module: Vue takes an async component's `default` only from one.
    __esModule: true,
    default: defineComponent({
      props: { modelValue: { type: Boolean, default: false } },
      emits: ['update:modelValue'],
      setup(props, { emit }) {
        const isOpen = computed({
          get: () => props.modelValue,
          set: (open: boolean) => emit('update:modelValue', open),
        })
        useCloseOnSignIn(isOpen)
        return () => (props.modelValue
          ? h('div', { 'data-test': marker, 'onClick': () => { isOpen.value = false } })
          : null)
      },
    }),
  }
}
