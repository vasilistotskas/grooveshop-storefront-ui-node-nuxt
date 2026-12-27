/**
 * `UFormField` `ui` slots for a field whose label only a screen reader hears.
 *
 * Nuxt UI's vertical `UFormField` adds `mt-1` (4 px) to its `container` slot
 * whenever a `label` is set, to leave room beneath a visible label
 * (`.nuxt/ui/form-field.ts`). Hiding the label with `label: 'sr-only'` leaves
 * that 4 px margin behind, pushing an inline field 4 px lower than the button
 * beside it. Resetting `container` to `mt-0` removes the gap in every design.
 */
export const HIDDEN_LABEL_FIELD_UI = {
  label: 'sr-only',
  container: 'mt-0',
} as const
