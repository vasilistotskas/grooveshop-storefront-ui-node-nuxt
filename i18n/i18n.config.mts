// The extension is spelled out on purpose. @nuxtjs/i18n's resource plugin
// resolves every import of this file with @nuxt/kit `resolvePath`, one
// awaited `stat` per guess. `./locales` is first the `locales/` folder, so
// it took ten stats to reach `locales.ts`, and each one waited behind the
// build's other plugins: about 4 s per build in Rolldown's PLUGIN_TIMINGS
// report, for 10 ms of work (storefront #565).
import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from './locales.ts'

export default defineI18nConfig(() => ({
  availableLocales: [...SUPPORTED_LOCALES],
  locale: DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  fallbackWarn: false,
  missingWarn: false,
  numberFormats: {
    el: {
      currency: {
        style: 'currency',
        currency: 'EUR',
        notation: 'standard',
      },
      decimal: {
        style: 'decimal',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      },
      percent: {
        style: 'percent',
        useGrouping: false,
      },
      weight: {
        style: 'unit',
        unit: 'kilogram',
        maximumFractionDigits: 1,
      },
    },
    en: {
      currency: {
        style: 'currency',
        currency: 'EUR',
        notation: 'standard',
      },
      decimal: {
        style: 'decimal',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      },
      percent: {
        style: 'percent',
        useGrouping: false,
      },
      weight: {
        style: 'unit',
        unit: 'kilogram',
        maximumFractionDigits: 1,
      },
    },
  },
}))
