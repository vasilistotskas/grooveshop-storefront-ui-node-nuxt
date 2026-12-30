import { createI18n } from 'vue-i18n'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '~~/i18n/locales'
import type { SupportedLocale } from '~~/i18n/locales'
import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'

type BuilderLabelMessages = typeof el
type BuilderWindow = keyof BuilderLabelMessages['windows']
type BuilderDesignAsk = keyof BuilderLabelMessages['designAsks']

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

/** The icons a shop looks for first, in the order the picker shows them: the ones named under `usualIcons` in the label files, by their name in the builder's set. */
export const BUILDER_USUAL_ICONS: readonly string[] = Object.keys(el.usualIcons).map(name => `i-${BUILDER_ICON_SET}-${name}`)

/** The key of an icon's name in the label files: a usual one's, else that of one of `BUILDER_ICONS`. */
const builderIconKey = (icon: string) => BUILDER_USUAL_ICONS.includes(icon)
  ? `usualIcons.${icon.slice(`i-${BUILDER_ICON_SET}-`.length)}`
  : `options.icon.${icon}`

/**
 * Labels in the editor's language (the route's locale, not the language
 * being edited). Each function reads the locale when it runs, so a template
 * that calls it re-renders on a language switch.
 */
export function useBuilderLabels() {
  const { locale } = useI18n({ useScope: 'global' })
  const labels = (composer ??= createComposer())
  const read = (key: string) => labels.t(key, {}, { locale: locale.value })
  /**
   * What a block type is called. A type this build does not define (a
   * document written by another build) is shown by its type name, which
   * is what the merchant would have to report.
   */
  const blockLabel = (type: string) => labels.te(`blocks.${type}.label`, DEFAULT_LOCALE) ? read(`blocks.${type}.label`) : type

  /** What the library says of one thing it offers, and finds it by in every language of the editor. */
  const libraryOffer = (key: string) => {
    const everywhere = (text: 'label' | 'words' | 'description') => SUPPORTED_LOCALES.map(code => labels.t(`${key}.${text}`, {}, { locale: code }))
    return {
      label: read(`${key}.label`),
      description: read(`${key}.description`),
      texts: (): BuilderLibraryTexts => ({ names: everywhere('label'), words: everywhere('words'), descriptions: everywhere('description') }),
    }
  }

  return {
    blockLabel,
    /** What a block the library offers is, in a line, and what it is found by, whichever language the editor is in. */
    blockOffer: (type: string) => libraryOffer(`blocks.${type}`),
    /** The same of a ready kind of a block (a form's email field); none for a preset the library does not offer by itself. */
    presetOffer: (type: string, preset: string) => labels.te(`presetNames.${type}.${preset}.label`, DEFAULT_LOCALE) ? libraryOffer(`presetNames.${type}.${preset}`) : undefined,
    /** The same of a ready form (`builderFormDesigns`). */
    formDesignOffer: (name: string) => libraryOffer(`formDesigns.${name}`),
    /** Why what holds a block takes no more of it (`editor.most`). */
    mostText: (type: string) => read(`blocks.${type}.most`),
    /** What a static part of a section is called, by its slot (`primaryButton`): one name per slot, whichever section has it. */
    partLabel: (slot: string) => read(`parts.${slot}.label`),
    /** What a section or block is called: its own title where it has one, else what its type is called. */
    nodeLabel: (node: BuilderNode) => builderNodeTitle(node, builderEditorBlocks) ?? blockLabel(builderBlockType(node)),
    /** What a window of the editor's bar is called, on the control that opens it and as its title. */
    windowLabel: (window: BuilderWindow) => read(`windows.${window}`),
    /** What the assistant is asked, in the person's name, about a design they gave: to read it into a plan, and to build the plan they confirmed. */
    designAsk: (ask: BuilderDesignAsk) => read(`designAsks.${ask}`),
    groupLabel: (group: BuilderEditorGroup) => read(`groups.${group}`),
    /** What a page type of the storefront's static routes is called (`template:<name>`; Django holds no other). */
    templateLabel: (name: StaticLayoutPageType) => read(`templates.${name}`),
    /** What a group of sections in the library is called, and a group of elements. */
    categoryLabel: (category: (typeof BUILDER_BLOCK_CATEGORIES)[number]) => read(`categories.${category}`),
    elementGroupLabel: (group: BuilderElementGroup) => read(`elementGroups.${group}`),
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
      return kind === 'template' && isStaticLayoutPageType(name) ? read(`templates.${name}`) : pagePath(name) ?? name
    },
    /** What a setting is called in the form of a block of `type`: the block's own name for it, else the one every block shares (`builderSettingTextKey`). */
    settingLabel: (type: string, path: string) => read(builderSettingTextKey(type, path, 'label') ?? `settings.${path}.label`),
    /** A setting's help line in the form of a block of `type`, for the settings that have one, by the same rule. */
    settingHelp: (type: string, path: string): string | undefined => {
      const key = builderSettingTextKey(type, path, 'help')
      return key ? read(key) : undefined
    },
    /** What a page's own setting is called (`seoTitle`, `heading`: the root settings of a page or template). */
    documentSettingLabel: (key: string) => read(`documentSettings.${key}.label`),
    /** A page's own setting's help line. */
    documentSettingHelp: (key: string) => read(`documentSettings.${key}.help`),
    /** What a part of an element is called, where its style is set (`root`, `title`). */
    stylePartLabel: (part: string) => read(`styleParts.${part}`),
    /** What a scale of the style is called, and each of its steps (`STYLE_CLASSES`). */
    styleScaleLabel: (scale: string) => read(`styleScales.${scale}.label`),
    styleStepLabel: (scale: string, step: string) => read(`styleScales.${scale}.steps.${step}`),
    /** What a choice of a setting is called in the form of a block of `type`: the block's own word for it, else the one every block shares, by the setting's own name (the last part of its path). */
    optionLabel: (type: string, path: string, value: string) => {
      const key = `options.${path.split('.').at(-1)}.${value}`
      return read(labels.te(`blocks.${type}.${key}`, DEFAULT_LOCALE) ? `blocks.${type}.${key}` : key)
    },
    /** What an icon is called, whichever setting holds it: the editor's name for one the stores use most (`builderIconKey`), else its own in its set, which is English. */
    iconLabel: (icon: string): { label: string, lang?: string } => {
      const key = builderIconKey(icon)
      if (labels.te(key, DEFAULT_LOCALE)) return { label: read(key) }
      const name = icon.replace(/^i-(?:fa6-solid|heroicons|lucide)-/, '').replaceAll('-', ' ')
      return { label: name.charAt(0).toUpperCase() + name.slice(1), lang: 'en' }
    },
    /** The editor's names of an icon in every language, to be found by; none for one that goes by its own. */
    iconNames: (icon: string): string[] => labels.te(builderIconKey(icon), DEFAULT_LOCALE)
      ? SUPPORTED_LOCALES.map(code => labels.t(builderIconKey(icon), {}, { locale: code }))
      : [],
    /**
     * What a problem Django named says: in the editor's own words, with the
     * section's name, for a refusal about a page's working part, or a
     * section group's (`problems.<code>`, `groupProblems.<code>`, whose `params.type` is the section); in Django's
     * otherwise.
     */
    problemText: ({ code, message, params }: Pick<PublishProblem, 'code' | 'message' | 'params'>): string => {
      const key = `${params?.template?.startsWith('group:') ? 'groupProblems' : 'problems'}.${code}`
      return params?.type && labels.te(key, DEFAULT_LOCALE)
        ? labels.t(key, { name: blockLabel(params.type) }, { locale: locale.value })
        : message
    },
    /** What a fixed route a link may name is called (`/`, `/products`, `/account/login`). */
    routeLabel: (route: string) => read(`routes.${builderRouteLabelKey(route)}`),
  }
}
