// @vitest-environment happy-dom
// The notice's words are read from its file by an XML parser.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '~~/i18n/locales'
import type { SupportedLocale } from '~~/i18n/locales'
import { readBlockMessages } from '~~/modules/text-catalogue/extract'
import { LEGAL_GUARANTEE_NOTICES } from '~/utils/legalGuarantee'
import { REPO } from '../../../helpers/sourceText'

/**
 * The SHA-256 of the Commission's own files (the SVG archive of "High-resolution
 * vector files of the EU notice and label for product guarantees",
 * `GS_2025.08273_01_EL 1.svg` and `..._EN 1.svg`, downloaded 2026-12-24).
 * Regulation (EU) 2025/1960 Annex I: no element of the notice may be edited.
 * A new hash is only ever a new file from the Commission.
 */
const OFFICIAL_SHA256: Record<SupportedLocale, string> = {
  el: 'b18563c25be521aea5505c258fda0338981423e10b207b100fcfc6d134a7e99e',
  en: 'a74177b94db70118753b5a7dfcdbae41272d34a92c752845ef12f06b8bfca13b',
}

const asset = (locale: SupportedLocale) =>
  readFileSync(resolve(REPO, 'app/assets/legal-guarantee', `${locale}.svg`))

/** The notice's own text layer, one entry per block of text, list numbers aside. */
function noticeText(locale: SupportedLocale): string[] {
  const svg = new DOMParser().parseFromString(asset(locale).toString('utf8'), 'image/svg+xml')
  return [...svg.querySelectorAll('g[id$="-content"] text')]
    .map(block => (block.textContent ?? '').replace(/\s+/g, ' ').trim())
    .filter(text => !/^\d$/.test(text))
}

/** The dialog's keys that hold the notice's words, in the notice's order. */
const NOTICE_KEYS = [
  'claim', 'rights', 'not_as_described', 'not_working', 'liable', 'remedy_repair',
  'remedy_reduction', 'what_to_do', 'step_contact', 'step_proof', 'longer',
  'more_information', 'address', 'commercial',
]

describe('the legal guarantee notice', () => {
  it('has a notice for every language of the storefront', () => {
    expect(Object.keys(LEGAL_GUARANTEE_NOTICES).sort()).toEqual([...SUPPORTED_LOCALES].sort())
  })

  it.each(SUPPORTED_LOCALES)('serves the Commission\'s file unchanged (%s)', (locale) => {
    expect(LEGAL_GUARANTEE_NOTICES[locale].file.endsWith(`/legal-guarantee/${locale}.svg`)).toBe(true)
    expect(createHash('sha256').update(asset(locale)).digest('hex')).toBe(OFFICIAL_SHA256[locale])
  })

  // The text under the picture is what a phone and a screen reader read, so it
  // is the notice's own words, all of them and in its order.
  it.each(SUPPORTED_LOCALES)('says the notice\'s own words in text (%s)', (locale) => {
    const source = readFileSync(resolve(REPO, 'app/components/LegalGuarantee/Dialog.vue'), 'utf8')
    const texts = readBlockMessages(source, 'Dialog.vue', SUPPORTED_LOCALES).get(locale)!
    const [title, ...body] = noticeText(locale)

    expect(NOTICE_KEYS.map(key => texts.get(key))).toEqual(body)
    // The picture's title is set in capitals, which Greek writes without accents.
    const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()
    expect(plain(String(texts.get('title')))).toBe(plain(title!))
  })
})
