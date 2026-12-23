import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'

/**
 * A native `submit` of the form a component draws, which is what its submit
 * button, Enter in a field and a script's `requestSubmit()` all send, and what
 * follows it. Nothing for a component that draws no form.
 */
export async function submitForm(wrapper: VueWrapper): Promise<void> {
  const form = wrapper.find('form')
  if (form.exists()) await form.trigger('submit')
  await flushPromises()
}
