/**
 * The icons the page builder's stores use most, written `i-<set>-<name>` as
 * the stores save them. Every other icon of the builder's set
 * (`BUILDER_ICON_SET`) can be chosen too (`builderField.icon()`); these are
 * the ones with a name in both languages (`app/builder/labels/<locale>.json`,
 * `options.icon`) and a place in the icon client bundle (`nuxt.config.ts`,
 * `icon.clientBundle`, through `builderIconBundleName`), so no page carries
 * their drawing apart (`resolveIcons`).
 *
 * Django reads them as the catalogue's `icons`, for the fields that hold one
 * icon outside a block (a blog category's).
 *
 * It imports nothing: `nuxt.config.ts` reads it in Node, outside the app's
 * type graph (the upgrade is the `icon` step of `upgradeSteps.ts`). It holds every icon the
 * stores had published on 2026-11-13, the trust badge's preset, the icons the
 * bundle listed for database content before it, and the gamepad a store's
 * blog category drew as a picture (2026-11-21).
 */
export const BUILDER_ICONS = [
  'i-fa6-solid-desktop',
  'i-fa6-solid-gamepad',
  'i-fa6-solid-globe',
  'i-fa6-solid-microchip',
  'i-fa6-solid-mobile',
  'i-fa6-solid-network-wired',
  'i-fa6-solid-robot',
  'i-fa6-solid-shield',
  'i-fa6-solid-shuffle',
  'i-heroicons-arrow-uturn-left',
  'i-heroicons-briefcase',
  'i-heroicons-building-storefront',
  'i-heroicons-chat-bubble-left-right',
  'i-heroicons-globe-europe-africa',
  'i-heroicons-hand-raised',
  'i-heroicons-information-circle',
  'i-heroicons-lifebuoy',
  'i-heroicons-light-bulb',
  'i-heroicons-lock-closed',
  'i-heroicons-rectangle-group',
  'i-heroicons-shield-check',
  'i-heroicons-shopping-bag',
  'i-heroicons-sparkles',
  'i-heroicons-sun',
  'i-heroicons-truck',
  'i-lucide-battery-charging',
  'i-lucide-code',
  'i-lucide-cpu',
  'i-lucide-drafting-compass',
  'i-lucide-gauge',
  'i-lucide-graduation-cap',
  'i-lucide-hard-hat',
  'i-lucide-radio',
  'i-lucide-shield',
  'i-lucide-shield-check',
  'i-lucide-sliders-horizontal',
  'i-lucide-traffic-cone',
  'i-lucide-wrench',
  'i-lucide-zap',
] as const

export type BuilderIcon = (typeof BUILDER_ICONS)[number]

/** The icon set the builder offers whole: the interface's own, Lucide (ISC licence), as the installed `@iconify-json/lucide` has it. */
export const BUILDER_ICON_SET = 'lucide'

/**
 * An icon's name as a setting holds it. A page is read by the shape alone, so
 * an unknown name takes its icon away and never its section (`resolveIcons`);
 * whether the name is one of the catalogue's `iconSets` is checked on save, by
 * what reads `BUILDER_ICON_FORMAT` in a setting's schema.
 */
export const BUILDER_ICON_PATTERN = /^i-(?:fa6-solid|heroicons|lucide)-[a-z0-9]+(?:-[a-z0-9]+)*$/

/** The JSON Schema `format` of an icon setting: `i-<set>-<name>`, with `<name>` listed under `<set>` in the catalogue's `iconSets`. */
export const BUILDER_ICON_FORMAT = 'builder-icon'

/** The icon sets the list draws from, as `BUILDER_ICON_PATTERN` names them: installed `@iconify-json/*` packages, in the server bundle too. */
export const BUILDER_ICON_SETS = ['fa6-solid', 'heroicons', 'lucide'] as const

/**
 * An icon of the list as the icon bundle names it, `i-<set>:<name>`: the
 * bundle splits a name at its colon, and a set's own name may hold a hyphen
 * (`fa6-solid`), so the set is read off `BUILDER_ICON_SETS`.
 */
export function builderIconBundleName(icon: BuilderIcon): string {
  const set = BUILDER_ICON_SETS.find(candidate => icon.startsWith(`i-${candidate}-`))
  if (!set) throw new Error(`${icon} is from none of BUILDER_ICON_SETS`)
  return `i-${set}:${icon.slice(`i-${set}-`.length)}`
}

/**
 * The list's entry for an icon name as a store saved it: the same name, or
 * its `i-<set>:<name>` spelling, which @nuxt/icon reads alike and which the
 * free-text field took before the list (`i-lucide:shield`). `undefined` for
 * a name the list does not hold.
 */
export function builderIconOf(name: string): BuilderIcon | undefined {
  return BUILDER_ICONS.find(icon => icon === name || icon === name.replace(':', '-'))
}
