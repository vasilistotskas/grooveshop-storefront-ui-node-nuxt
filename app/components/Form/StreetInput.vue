<script lang="ts" setup>
import { formBusInjectionKey } from '#ui/composables/useFormField'

/**
 * The street input of a form that asks for the house number apart, one for
 * every design; attributes and slots are UInput's. A browser holds "Ερμού 12Α"
 * as one line and HTML has no autofill token for a house number, so the
 * number is moved to its own field (`splitStreetNumber`):
 *
 * - when a value arrives whole: autofill, a paste, a drop, a suggestion;
 * - when the shopper leaves the field, never while they type ("Ερμού 1" is
 *   on its way to "Ερμού 12").
 *
 * A number the shopper typed is never replaced. One this input moved, and
 * nobody has touched since, follows the next address the browser fills in.
 */
defineOptions({ inheritAttrs: false })

const street = defineModel<string>()
const streetNumber = defineModel<string>('streetNumber')

const props = defineProps<{
  /** The number field's name in the form, checked again once it is filled. */
  streetNumberName: string
}>()

const formBus = inject(formBusInjectionKey, undefined)

/** The `inputType`s that put text in at once; typing has others. */
const WHOLE_VALUE_INPUTS: ReadonlySet<string> = new Set([
  'insertFromPaste',
  'insertFromDrop',
  // Firefox's autofill, and a suggestion picked in any browser.
  'insertReplacementText',
])

// The number this input moved, while its field still holds it.
let moved: string | undefined
watch(streetNumber, (value) => {
  if (value !== moved) moved = undefined
})

function setStreetNumber(value: string) {
  streetNumber.value = value
  formBus?.emit({ type: 'change', name: props.streetNumberName })
}

function moveStreetNumber(input: HTMLInputElement, autofilled = false) {
  const owned = moved !== undefined && streetNumber.value === moved
  if (streetNumber.value?.trim() && !owned) return

  const parts = splitStreetNumber(input.value)
  if (parts) {
    moved = parts.streetNumber
    street.value = parts.street
    // The model may already hold this street, and then nothing redraws it.
    input.value = parts.street
    setStreetNumber(parts.streetNumber)
  }
  else if (owned && autofilled) {
    // Another address, without a number: the last one's is not its own.
    moved = undefined
    setStreetNumber('')
  }
}

async function onInput(event: Event) {
  // Chromium and WebKit autofill with a plain `Event`, typing never does.
  const autofilled = !(event instanceof InputEvent)
  if (!autofilled && !WHOLE_VALUE_INPUTS.has(event.inputType)) return
  const input = event.target as HTMLInputElement
  // UInput writes the model after this listener.
  await nextTick()
  moveStreetNumber(input, autofilled)
}

// Fired on leaving the field after typing, and by Enter before it submits.
function onChange(event: Event) {
  moveStreetNumber(event.target as HTMLInputElement)
}
</script>

<template>
  <UInput
    v-model="street"
    v-bind="$attrs"
    @input="onInput"
    @change="onChange"
  />
</template>
