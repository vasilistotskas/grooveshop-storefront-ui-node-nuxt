import { DEFAULT_LOCALE } from '~~/i18n/locales'
import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'

/**
 * The text a preset starts with, by setting path (`presets.<type>.<preset>`),
 * in the language a draft is written in: the store's content, not the
 * editor's interface, so it never follows the editor's language.
 */
export function builderPresetText(type: string, preset: string): Readonly<Record<string, string>> | undefined {
  const presets: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>> = { el, en }[DEFAULT_LOCALE].presets
  return presets[type]?.[preset]
}
