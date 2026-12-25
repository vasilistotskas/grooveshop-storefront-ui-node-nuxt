import { createI18n } from 'vue-i18n'
import { DEFAULT_LOCALE } from '~~/i18n/locales'
import type { SupportedLocale } from '~~/i18n/locales'
import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'
import uiEl from '~/builder/labels/nuxt-ui.el.json'

type BuilderLabelMessages = typeof el

/**
 * The editor's names for the block catalogue: what each block, section
 * group and page type is called, in Greek and English
 * (`app/builder/labels/<locale>.json`).
 *
 * Its own composer, apart from the app's: these texts exist only in the
 * editor, so they stay out of the global locale files (every page would
 * carry them, and the store's text editor would offer them), and only the
 * editor's chunk imports this file. Every key is checked for both
 * languages by `test/unit/app/builder/labels.spec.ts`.
 */
const UI_LABELS: Readonly<Record<SupportedLocale, Readonly<Record<string, string>>>> = { el: uiEl, en: {} }
function uiLabel(key: string, locale: SupportedLocale): string {
  const name = key.replace(/\.label$/, '').split('.').at(-1)!
  const words = name.replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2').replaceAll('_', ' ').toLowerCase()
  return UI_LABELS[locale][name] ?? words.charAt(0).toUpperCase() + words.slice(1)
}

let composer: ReturnType<typeof createComposer> | undefined

function createComposer() {
  return createI18n<[BuilderLabelMessages], SupportedLocale, false>({
    legacy: false,
    locale: DEFAULT_LOCALE,
    fallbackLocale: DEFAULT_LOCALE,
    messages: { el, en },
  }).global
}

/**
 * The text a preset starts with, by setting path (`presets.<type>.<preset>`),
 * in the language a draft is written in: the store's content, not the
 * editor's interface, so it never follows the editor's language.
 */
export function builderPresetText(type: string, preset: string): Readonly<Record<string, string>> | undefined {
  const presets: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>> = { el, en }[DEFAULT_LOCALE].presets
  return presets[type]?.[preset]
}

/**
 * Labels in the editor's language (the route's locale, not the language
 * being edited). Each function reads the locale when it runs, so a template
 * that calls it re-renders on a language switch.
 */
export function useBuilderLabels() {
  const { locale } = useI18n({ useScope: 'global' })
  const labels = (composer ??= createComposer())
  /** The generated elements' names: a word of the file, else the key's own last word, until every one is named (`labels/nuxt-ui`). */
  const read = (key: string) => labels.te(key, DEFAULT_LOCALE)
    ? labels.t(key, {}, { locale: locale.value })
    : uiLabel(key, locale.value)
  /**
   * What a block type is called. A type this build does not define (a
   * document written by another build) is shown by its type name, which
   * is what the merchant would have to report.
   */
  const blockLabel = (type: string) => builderEditorBlocks.has(type) ? read(`blocks.${type}.label`) : type

  return {
    blockLabel,
    /** What a static part of a section is called, by its slot (`primaryButton`): one name per slot, whichever section has it. */
    partLabel: (slot: string) => read(`parts.${slot}.label`),
    /** What a section or block is called: its own title where it has one, else what its type is called. */
    nodeLabel: (node: BuilderNode) => builderNodeTitle(node, builderEditorBlocks) ?? blockLabel(builderBlockType(node)),
    groupLabel: (group: BuilderEditorGroup) => read(`groups.${group}`),
    /** What a page type of the storefront's static routes is called (`template:<name>`; Django holds no other). */
    templateLabel: (name: StaticLayoutPageType) => read(`templates.${name}`),
    /** What a tab of the add-section library is called. */
    categoryLabel: (category: (typeof BUILDER_BLOCK_CATEGORIES)[number]) => read(`categories.${category}`),
    /** What a design a new page can start from is called (`builderPageDesigns`), and what it is for. */
    pageDesignLabel: (name: string) => read(`pageDesigns.${name}.label`),
    pageDesignDescription: (name: string) => read(`pageDesigns.${name}.description`),
    /** What a store feature a block needs is called, as it reads after "needs". */
    featureLabel: (feature: StoreFeatureName) => read(`features.${feature}`),
    /** What a contrast rule of the theme is called: its catalogue name (`themeContrastRulesFor`), the one Django names a refused publish with. The theme panel's rows and the Publish dialog's warning. */
    contrastRuleLabel: (rule: ContrastRule) => rule.label[locale.value],
    /** What a contrast rule's Fix does, from the catalogue as its name. */
    contrastRuleFix: (rule: ContrastRule) => rule.fix[locale.value],
    /**
     * What a document is called, wherever one is named (the publish dialog
     * and its schedules, presence, share links, media in use): the theme and
     * a section group as the outline names them, a page type by its name, a
     * page the store made by its address.
     */
    documentLabel: (key: string): string => {
      const { kind, name = key } = parseBuilderDocumentKey(key)
      if (kind === 'theme') return read('documents.theme')
      if (kind === 'group' && isBuilderEditorGroup(name)) return read(`groups.${name}`)
      return kind === 'template' && isStaticLayoutPageType(name) ? read(`templates.${name}`) : pagePath(name)
    },
    /** What a setting is called, by its path (`prompt.title`): one name per setting, whichever block has it. */
    settingLabel: (path: string) => read(`settings.${path}.label`),
    /** A setting's help line in the form of a block of `type`, for the settings that have one: the block's own, else the shared one (`builderSettingHelpKey`). */
    settingHelp: (type: string, path: string): string | undefined => {
      const key = builderSettingHelpKey(type, path)
      return key ? read(key) : undefined
    },
    /** What a page's own setting is called (`seoTitle`, `heading`: the root settings of a page or template). */
    documentSettingLabel: (key: string) => read(`documentSettings.${key}.label`),
    /** A page's own setting's help line. */
    documentSettingHelp: (key: string) => read(`documentSettings.${key}.help`),
    /** What a choice of a setting is called, by the setting's own name (the last part of its path). */
    optionLabel: (path: string, value: string) => read(`options.${path.split('.').at(-1)}.${value}`),
    /**
     * What a problem Django named says: in the editor's own words, with the
     * section's name, for a refusal about a page's working part
     * (`problems.<code>`, whose `params.type` is the section); in Django's
     * otherwise.
     */
    problemText: ({ code, message, params }: Pick<PublishProblem, 'code' | 'message' | 'params'>): string => {
      const key = `problems.${code}`
      return params?.type && labels.te(key, DEFAULT_LOCALE)
        ? labels.t(key, { name: blockLabel(params.type) }, { locale: locale.value })
        : message
    },
    /** What a fixed route a link may name is called (`/`, `/products`, `/account/login`). */
    routeLabel: (route: string) => read(`routes.${builderRouteLabelKey(route)}`),
  }
}
