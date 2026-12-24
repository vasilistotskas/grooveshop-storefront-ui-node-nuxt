import type { SupportedLocale } from '~~/i18n/locales'
import noticeEl from '~/assets/legal-guarantee/el.svg?url'
import noticeEn from '~/assets/legal-guarantee/en.svg?url'

/**
 * The European Union's harmonised notice on the legal guarantee of
 * conformity (Implementing Regulation (EU) 2025/1960, Annex I), one per
 * language of the storefront.
 *
 * `file` is the Commission's own colour vector file, byte for byte: none of
 * its elements may be edited (Annex I, note 1), and online it is shown in
 * colour (note 5). `test/unit/app/utils/legalGuarantee.spec.ts` holds each
 * file's hash. It is a build asset, so its address changes with its bytes: a
 * file under `public/` would be cached for a year at one address.
 * `url` is the address its QR code encodes, which the Commission's guidelines
 * ask to offer as a link beside the notice.
 *
 * Source of the files: "High-resolution vector files of the EU notice and
 * label for product guarantees" (commission.europa.eu), the SVG archive,
 * `GS_2025.08273_01_EL 1.svg` and `..._EN 1.svg` (the `2` files are black
 * and white, for physical shops only).
 */
export const LEGAL_GUARANTEE_NOTICES: Record<SupportedLocale, { file: string, url: string }> = {
  el: {
    file: noticeEl,
    url: 'https://europa.eu/youreurope/citizens/consumers/shopping/guarantees-returns/index_el.htm',
  },
  en: {
    file: noticeEn,
    url: 'https://europa.eu/youreurope/guarantees',
  },
}

/** The notice's intrinsic size: A4 in points, as its `viewBox` states it. */
export const LEGAL_GUARANTEE_NOTICE_SIZE = { width: 595, height: 842 } as const
