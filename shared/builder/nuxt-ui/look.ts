import * as z from 'zod'

/**
 * How a merchant dresses a part of a component: design tokens, never classes.
 * Each token is a step of a scale the design owns, and each step is one static
 * Tailwind class, so a page's CSS holds these and no more, whatever a store saves.
 */
export const LOOK_CLASSES = {
  padding: { none: 'p-0', sm: 'p-2', md: 'p-4', lg: 'p-6', xl: 'p-10' },
  gap: { none: 'gap-0', sm: 'gap-2', md: 'gap-4', lg: 'gap-8', xl: 'gap-12' },
  width: { sm: 'max-w-sm', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl', full: 'w-full max-w-none' },
  columns: { one: 'sm:grid-cols-1 lg:grid-cols-1', two: 'sm:grid-cols-2 lg:grid-cols-2', three: 'sm:grid-cols-2 lg:grid-cols-3', four: 'sm:grid-cols-2 lg:grid-cols-4' },
  align: { start: 'items-start text-start', center: 'items-center text-center', end: 'items-end text-end' },
  radius: { none: 'rounded-none', sm: 'rounded-sm', md: 'rounded-lg', lg: 'rounded-2xl', full: 'rounded-full' },
  background: { none: 'bg-transparent', default: 'bg-default', muted: 'bg-muted', elevated: 'bg-elevated', inverted: 'bg-inverted text-inverted' },
  textColour: { default: 'text-default', muted: 'text-muted', highlighted: 'text-highlighted', primary: 'text-primary', secondary: 'text-secondary' },
  textSize: { xs: 'text-xs', sm: 'text-sm', md: 'text-base', lg: 'text-lg', xl: 'text-2xl', xxl: 'text-4xl' },
  weight: { normal: 'font-normal', medium: 'font-medium', bold: 'font-bold' },
  border: { none: 'ring-0', default: 'ring ring-default', strong: 'ring-2 ring-accented' },
  shadow: { none: 'shadow-none', sm: 'shadow-sm', lg: 'shadow-lg' },
} as const

export type LookToken = keyof typeof LOOK_CLASSES
export type PartLook = Partial<Record<LookToken, string>>
/** The look of a component, by its part (`root`, `body`). */
export type UiLook = Record<string, PartLook>

/** The setting: one schema of tokens for every part, so a component of twenty parts states it once. */
export const lookSetting = (parts: readonly string[]) => z.partialRecord(
  z.enum(parts as [string, ...string[]]),
  z.strictObject(Object.fromEntries(Object.entries(LOOK_CLASSES)
    .map(([token, steps]) => [token, z.enum(Object.keys(steps) as [string, ...string[]]).optional()]))),
)
