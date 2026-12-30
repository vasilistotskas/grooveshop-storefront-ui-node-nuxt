import type { ZodObject } from 'zod'
import { describe, expect, it } from 'vitest'
import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'
import { BUILDER_BLOCK_CATEGORIES, BUILDER_EDITOR_GROUPS } from '~~/shared/constants/builderEditor'
import { STATIC_LAYOUT_ROUTES } from '~~/shared/utils/staticLayoutRoutes'
import { LINK_ROUTES } from '~~/shared/constants/builder'
import { BUILDER_DOCUMENT_ROOTS, themeContrastRulesFor } from '~~/shared/builder/documentRoots'
import { BUILDER_ELEMENT_GROUP_NAMES } from '~/utils/builderLibrary'
import { builderPageDesigns } from '~/utils/builderPageDesigns'
import { BUILDER_SCHEMATICS } from '~/utils/builderSchematics'
import { builderRouteLabelKey, builderSettingsFields, flattenSettingsFields } from '~/utils/builderSettingsFields'
import { SUPPORTED_LOCALES } from '~~/i18n/locales'
import type { SupportedLocale } from '~~/i18n/locales'
import { BUILDER_ICONS } from '~~/shared/builder/icons'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * The editor names every block of this build, every section group and every
 * page type a static route renders (a `template:<name>` document), every
 * setting of every block with each of its choices, and every fixed route a
 * link may name, in
 * every language the storefront speaks (`app/builder/labels/<locale>.json`),
 * and names nothing that is not there: a block added without its labels, or
 * removed with them left behind, fails here rather than showing a merchant
 * a type name or keeping dead text.
 */
const blockTypes = realBlocks.map(block => block.type).sort()

/** Every settings field of every block, depth first. */
const fields = realBlocks.flatMap(block => flattenSettingsFields(builderSettingsFields(block)))
const settingPaths = [...new Set(fields.map(field => field.path))].sort()
/** Each block's settings fields, depth first, by block type. */
const fieldsOf = new Map(realBlocks.map(block => [block.type, flattenSettingsFields(builderSettingsFields(block))]))
/** The blocks that have a setting at `path`. */
const blocksWith = (path: string) => [...fieldsOf].filter(([, own]) => own.some(field => field.path === path)).map(([type]) => type)
/** The icons with a name in both languages: any other goes by its own, in its set. */
const usualIcons: readonly string[] = BUILDER_ICONS
/** Whether a block's setting at `path` offers `value` among its choices. */
const offers = (type: string, path: string, value: string) => (fieldsOf.get(type) ?? []).some(field =>
  field.path === path && (field.kind === 'icon' ? usualIcons : field.kind === 'choice' ? field.options : []).includes(value))
/** The choices each setting name offers, across blocks: `options.<name>.<value>`. */
const choices = fields.flatMap(field => field.kind === 'icon' ? usualIcons.map(value => `icon.${value}`) : field.kind === 'choice' ? field.options.map(value => `${field.path.split('.').at(-1)}.${value}`) : [])
const choiceKeys = [...new Set(choices)].sort()

/** Whether `text` names `label` as a word of its own, not inside a longer one («Large» is not in «Larger»). */
const mentions = (text: string, label: string) => {
  const at = text.indexOf(label)
  if (at === -1) return false
  const isWordChar = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}]/u.test(char)
  for (let start = at; start !== -1; start = text.indexOf(label, start + 1)) {
    if (!isWordChar(text[start - 1]) && !isWordChar(text[start + label.length])) return true
  }
  return false
}

/** The labels object flattened to dotted keys whose values are text. */
function keysOf(tree: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) => typeof value === 'object' && value !== null
    ? keysOf(value as Record<string, unknown>, `${prefix}${key}.`)
    : [`${prefix}${key}`])
}

const files: Record<SupportedLocale, typeof el> = { el, en }

describe.each(SUPPORTED_LOCALES)('the editor labels in %s', (locale) => {
  const labels = files[locale]

  it('cover the blocks of this build', () => {
    expect(blockTypes.length).toBeGreaterThan(0)
    expect(Object.keys(labels.blocks).sort()).toEqual(blockTypes)
  })

  it('name every block with text', () => {
    const blank = Object.entries(labels.blocks).filter(([, block]) => block.label.trim() === '').map(([type]) => type)

    expect(blank).toEqual([])
  })

  // What the library offers is what has a picture (`builderSchematics.spec.ts`).
  it.each(['description', 'words'] as const)('give the %s of every block the library offers, and of no other', (text) => {
    const written = Object.entries<{ label: string, description?: string, words?: string }>(labels.blocks).filter(([, block]) => block[text]?.trim()).map(([type]) => type)

    expect(written.sort()).toEqual(Object.keys(BUILDER_SCHEMATICS).sort())
  })

  it('say what a block is in a line that is not its name', () => {
    // A ready kind of a block and a ready form are rows of the library too.
    const lines = Object.entries<{ label: string, description?: string }>({ ...labels.blocks, ...labels.presetNames.input, ...labels.formDesigns }).flatMap(([type, { label, description }]) => description ? [{ type, label, description }] : [])

    expect(lines.filter(({ label, description }) => description.length > 80 || !description.endsWith('.') || description === `${label}.`)).toEqual([])
    expect(new Set(lines.map(({ description }) => description)).size).toBe(lines.length)
  })

  it('name every page type a static route renders, and only those', () => {
    expect(Object.keys(labels.templates).sort()).toEqual(Object.keys(STATIC_LAYOUT_ROUTES).sort())
    expect(Object.values(labels.templates).every(label => label.trim() !== '')).toBe(true)
  })

  it('name every window the editor\'s bar opens', () => {
    expect(Object.keys(labels.windows)).toEqual(['newPage', 'share', 'history'])
    expect(Object.values(labels.windows).every(label => label.trim() !== '')).toBe(true)
  })

  it('say both asks about a design a person gives', () => {
    expect(Object.keys(labels.designAsks)).toEqual(['read', 'build'])
    expect(Object.values(labels.designAsks).every(ask => ask.trim() !== '')).toBe(true)
  })

  it('name every setting of every block, and only those', () => {
    const named = keysOf(labels.settings).filter(key => key.endsWith('.label')).map(key => key.slice(0, -'.label'.length)).sort()

    expect(named).toEqual(settingPaths)
  })

  it('say the least and the most a text may have as limits, never as "fewer" and "more"', () => {
    const { minlength, maxlength } = labels.settings

    expect([minlength.label, maxlength.label]).toEqual({ el: ['Τουλάχιστον (χαρακτήρες)', 'Το πολύ (χαρακτήρες)'], en: ['Fewest characters', 'Most characters'] }[locale])
  })

  it('name and explain every setting a page or template holds of its own, and only those', () => {
    const keys = [...new Set([BUILDER_DOCUMENT_ROOTS.page, BUILDER_DOCUMENT_ROOTS.template].flatMap(root => Object.keys((root!.schema as ZodObject).shape)))].sort()

    expect(keys.length).toBeGreaterThan(0)
    expect(Object.keys(labels.documentSettings).sort()).toEqual(keys)
    expect(Object.values(labels.documentSettings).every(setting => setting.label.trim() !== '' && setting.help.trim() !== '')).toBe(true)
  })

  it('name the usual icons of the picker, the same in the same order in every language, and none twice', () => {
    const names = Object.values(labels.usualIcons)

    expect(Object.keys(labels.usualIcons)).toEqual(Object.keys(el.usualIcons))
    expect(names.length).toBeGreaterThan(0)
    expect(names.filter(name => name.trim() === '')).toEqual([])
    // Two icons side by side in the picker, told apart by a screen reader.
    const all = [...names, ...Object.values(labels.options.icon)]
    expect(all.filter((name, at) => all.indexOf(name) !== at)).toEqual([])
    expect(Object.keys(labels.usualIcons).filter(name => usualIcons.includes(`i-lucide-${name}`))).toEqual([])
  })

  it('name every choice a setting offers, and only those', () => {
    expect(keysOf(labels.options).sort()).toEqual(choiceKeys)
  })

  it('name every part of an element a style goes on, every scale and each of its steps, and no other', () => {
    const parts = [...new Set(fields.flatMap(field => field.kind === 'style' ? field.parts : []))].sort()
    const steps = [...new Set(fields.flatMap(field => field.kind === 'style' ? Object.entries(field.scales).flatMap(([scale, values]) => [`${scale}.label`, ...values.map(value => `${scale}.steps.${value}`)]) : []))].sort()

    expect(parts.length).toBeGreaterThan(0)
    expect(Object.keys(labels.styleParts).sort()).toEqual(parts)
    expect(keysOf(labels.styleScales).sort()).toEqual(steps)
  })

  it('name every fixed route a link may name, and only those', () => {
    expect(Object.keys(labels.routes).sort()).toEqual(LINK_ROUTES.map(builderRouteLabelKey).sort())
  })

  it('leave no name blank', () => {
    const blank = keysOf({ settings: labels.settings, options: labels.options, routes: labels.routes, styleParts: labels.styleParts, styleScales: labels.styleScales })
      .filter(key => String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], labels)).trim() === '')

    expect(blank).toEqual([])
  })

  it('name every store feature a block needs, and only those', () => {
    const needed = [...new Set(realBlocks.flatMap(block => block.feature ?? []))].sort()

    expect(Object.keys(labels.features).sort()).toEqual(needed)
  })

  it('name every group of the add-section library, and only those', () => {
    expect(Object.keys(labels.categories).sort()).toEqual([...BUILDER_BLOCK_CATEGORIES].sort())
    expect(Object.keys(labels.elementGroups).sort()).toEqual([...BUILDER_ELEMENT_GROUP_NAMES].sort())
  })

  it('name every design a new page can start from, say what it is for, and name no other', () => {
    expect(Object.keys(labels.pageDesigns).sort()).toEqual([...builderPageDesigns.keys()].sort())
    expect(Object.values(labels.pageDesigns).filter(({ label, description }) => !label.trim() || !description.trim())).toEqual([])
  })

  it('name every section group the editor shows, and only those', () => {
    expect(Object.keys(labels.groups).sort()).toEqual([...BUILDER_EDITOR_GROUPS].sort())
    expect(Object.values(labels.groups).every(label => label.trim() !== '')).toBe(true)
  })

  // A line true of one block only is written under that block
  // (`blocks.<type>.settings.<path>.help`, `builderSettingTextKey`), where no
  // other block with the setting reads it.
  it('name and explain a block\u2019s own setting only under a setting that block has', () => {
    const own = Object.entries(labels.blocks).flatMap(([type, block]) => 'settings' in block ? keysOf(block.settings).map(key => ({ type, key })) : [])
    const stray = own.filter(({ type, key }) => !/\.(?:help|label)$/.test(key) || !blocksWith(key.replace(/\.\w+$/, '')).includes(type))

    expect(own.length).toBeGreaterThan(0)
    expect(stray).toEqual([])
  })

  // A word true of one block's choice only (where a box starts beside its button) is written under that block, for all its choices or none.
  it('name in a block\u2019s own words only the choices that block has, all of them', () => {
    const own = Object.entries(labels.blocks).flatMap(([type, block]) => 'options' in block ? Object.entries(block.options).map(([path, words]) => ({ type, path, values: Object.keys(words) })) : [])
    const wrong = own.filter(({ type, path, values }) => fieldsOf.get(type)!.find(field => field.path === path && field.kind === 'choice' && field.options.toSorted().join() === values.toSorted().join()) === undefined)

    expect(own.map(({ type, path }) => `${type}.${path}`).sort()).toEqual(['dropdown_menu.align', 'page_feature.orientation', 'popover.align', 'pricing_plans.orientation'])
    expect(wrong).toEqual([])
  })

  // A shared help line shows on every block with the setting, so it may not
  // name a choice some of them do not offer: the posts band's icon line named
  // its «Κάρτα με άρθρα» layout and showed on the footer columns (2026-11-13).
  it('name in a shared help line no choice that a block with the setting lacks', () => {
    const optionLabels = keysOf(labels.options).map((key) => {
      const [name, ...value] = key.split('.')
      return { name: name!, value: value.join('.'), label: String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], labels.options)) }
    })
    const leaks = keysOf(labels.settings).filter(key => key.endsWith('.help')).flatMap((key) => {
      const path = key.slice(0, -'.help'.length)
      const help = String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], labels.settings))
      const named = [...new Set(optionLabels.map(({ label }) => label))].filter(label => mentions(help, label))
      return named.flatMap((label) => {
        // A label the setting's own choices carry names that choice; any other names its own setting's.
        const ownChoice = optionLabels.filter(option => option.label === label && option.name === path)
        const meant = ownChoice.length > 0 ? ownChoice : optionLabels.filter(option => option.label === label)
        return blocksWith(path)
          .filter(type => !meant.some(({ name, value }) => offers(type, name, value)))
          .map(type => `${path}: «${label}» (${meant.map(({ name, value }) => `${name}.${value}`).join(', ')}) on ${type}`)
      })
    })

    expect(leaks).toEqual([])
  })

  // A contrast rule's name and what its Fix does are the catalogue's
  // (`themeContrastRulesFor`), the one source the theme panel, the Publish
  // dialog and Django's refusal read: every rule of every design has both in
  // this language, and no two rules of a design share a name.
  it.each([[null], ['volt' as const]])('come, for the contrast rules of design %s, from the catalogue: a name and a Fix each', (design) => {
    const rules = themeContrastRulesFor(design)

    expect(rules.filter(rule => !rule.label[locale].trim() || !rule.fix[locale].trim()).map(({ id }) => id)).toEqual([])
    expect(new Set(rules.map(rule => rule.label[locale])).size).toBe(rules.length)
  })

  it('name no contrast rule here: the catalogue does', () => {
    expect(labels).not.toHaveProperty('contrastRules')
  })
})
