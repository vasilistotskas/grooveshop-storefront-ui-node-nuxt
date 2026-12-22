import type { DOMWrapper } from '@vue/test-utils'

/** An input as `get()` or `find()` answers it. */
type Input = Pick<DOMWrapper<Element>, 'element' | 'trigger'>

/**
 * How text gets into an input, event for event as browsers do it: typing,
 * pasting and leaving measured in Chromium 160 and WebKit 27, autofill in
 * Chromium 160 and read in WebKit's and Firefox's sources.
 * `setValue` fires one plain `input`, which is an autofill, not typing.
 */

function put(input: Input, value: string, event: Event) {
  (input.element as HTMLInputElement).value = value
  input.element.dispatchEvent(event)
}

const inputEvent = (inputType: string) => new InputEvent('input', { bubbles: true, inputType })

/** The browser fills the field: a plain `input`, then `change`. */
export async function autofill(input: Input, value: string) {
  put(input, value, new Event('input', { bubbles: true }))
  // A browser runs microtasks between the two events.
  await nextTick()
  await input.trigger('change')
}

/** One key at a time after what the field holds, the field still focused. */
export async function typeText(input: Input, text: string) {
  for (const key of text) {
    put(input, (input.element as HTMLInputElement).value + key, inputEvent('insertText'))
    await nextTick()
  }
}

/** The whole value replaced in one `InputEvent` (`insertFromPaste`, `insertReplacementText`). */
export async function replaceText(input: Input, value: string, inputType: string) {
  put(input, value, inputEvent(inputType))
  await nextTick()
  await nextTick()
}

/** The focus moves on after an edit: `change`, then `blur`. */
export async function leave(input: Input) {
  await input.trigger('change')
  await input.trigger('blur')
}
