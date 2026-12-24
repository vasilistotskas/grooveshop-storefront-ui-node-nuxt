import type { VueWrapper } from '@vue/test-utils'
import { flushPromises } from '@vue/test-utils'

/** The boxes a code is typed in (`UPinInput`), or the one field of a recovery code. */
export const codeBoxes = (wrapper: VueWrapper) =>
  wrapper.findAll<HTMLInputElement>('input[autocomplete="one-time-code"]')

/** What the boxes hold, as one string. */
export const boxedCode = (wrapper: VueWrapper) =>
  codeBoxes(wrapper).map(box => box.element.value).join('')

/** Types `code` from the box at `from` on, one key a box, as a person does. */
export async function typeInBoxes(wrapper: VueWrapper, code: string, from = 0): Promise<void> {
  for (const [index, character] of [...code].entries()) {
    const box = codeBoxes(wrapper)[from + index]!
    // What the box holds once the key lands in it: after the character there.
    await box.setValue(`${box.element.value}${character}`)
    await flushPromises()
  }
}
