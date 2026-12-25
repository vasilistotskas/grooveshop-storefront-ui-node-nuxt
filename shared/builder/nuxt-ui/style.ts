import * as z from 'zod'

/**
 * How a merchant dresses a part of an element: steps of scales the design
 * owns, never a class or a value of their own. A step is one static Tailwind
 * class (written out here, so the build has it), so whatever a store saves
 * stays inside the design, in light and dark, and a page's stylesheet does not
 * grow with it.
 */
export const STYLE_CLASSES = {
  padding: { none: 'p-0', sm: 'p-2', md: 'p-4', lg: 'p-6', xl: 'p-10' },
  gap: { none: 'gap-0', sm: 'gap-2', md: 'gap-4', lg: 'gap-8', xl: 'gap-12' },
  width: { sm: 'max-w-sm', md: 'max-w-xl', lg: 'max-w-3xl', full: 'max-w-none' },
  textAlign: { start: 'text-start', center: 'text-center', end: 'text-end' },
  radius: { none: 'rounded-none', sm: 'rounded-sm', md: 'rounded-lg', lg: 'rounded-2xl', full: 'rounded-full' },
  background: { default: 'bg-default', muted: 'bg-muted', elevated: 'bg-elevated', accented: 'bg-accented' },
  textColor: { default: 'text-default', muted: 'text-muted', toned: 'text-toned', highlighted: 'text-highlighted', primary: 'text-primary' },
  textSize: { xs: 'text-xs', sm: 'text-sm', md: 'text-base', lg: 'text-lg', xl: 'text-2xl', xxl: 'text-4xl' },
  textWeight: { normal: 'font-normal', medium: 'font-medium', bold: 'font-bold' },
  border: { none: 'ring-0', thin: 'ring ring-default', strong: 'ring-2 ring-accented' },
  shadow: { none: 'shadow-none', sm: 'shadow-sm', lg: 'shadow-lg' },
} as const

export type StyleScale = keyof typeof STYLE_CLASSES
/** The steps chosen for one part. */
export type PartStyle = Partial<Record<StyleScale, string>>
/** The style of an element, by the part of it each is set on (`root`, `title`). */
export type ElementStyle = Record<string, PartStyle>

/** The setting of the style of an element that has `parts`: one shape of steps for every part, so it is written once however many there are. */
export const styleSetting = (parts: readonly string[]) => z.partialRecord(
  z.enum(parts as [string, ...string[]]),
  z.strictObject(Object.fromEntries(Object.entries(STYLE_CLASSES)
    .map(([scale, steps]) => [scale, z.enum(Object.keys(steps) as [string, ...string[]]).optional()]))),
)
