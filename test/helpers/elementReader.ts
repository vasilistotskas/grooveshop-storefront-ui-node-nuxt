import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'

/**
 * What a `use<Type>Element` composable returns, called inside a mounted
 * component the way a section calls it: on the editor's preview
 * (`onCanvas`, which `PageSection/Renderer` provides) or off it.
 */
export async function elementReader<Reader>(useReader: () => Reader, onCanvas = false): Promise<Reader> {
  let reader: Reader | undefined
  const Child = defineComponent({
    setup() {
      reader = useReader()
      return () => h('div')
    },
  })
  const Host = defineComponent({
    setup() {
      if (onCanvas) provideBuilderPartMark()
      return () => h(Child)
    },
  })
  await mountSuspended(Host, { route: false })
  return reader!
}
