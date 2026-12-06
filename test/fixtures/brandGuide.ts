import type {
  BrandGuide,
  BrandGuideHistoryEntry,
  BrandGuideLimits,
  PaginatedBrandGuideHistoryEntryList,
} from '~~/shared/openapi/types.gen'

export const DEFAULT_BRAND_GUIDE_LIMITS: BrandGuideLimits = {
  maxAboutLength: 600,
  maxToneLength: 800,
  maxAvoidLength: 800,
  maxExamples: 5,
  maxExampleLength: 300,
  maxNeverTranslate: 100,
  maxNeverTranslateLength: 64,
}

export function makeBrandGuide(overrides: Partial<BrandGuide> = {}): BrandGuide {
  return {
    revision: 1,
    formOfAddress: 'formal',
    neverTranslate: ['GrooveShop'],
    languages: {
      el: {
        about: 'Ελληνικό ηλεκτρονικό κατάστημα.',
        tone: 'Φιλικό, καθαρό και ευγενικό.',
        avoid: 'Υπερβολές και κεφαλαία.',
        examples: ['Καλώς ήρθατε στο κατάστημά μας.'],
      },
      en: {
        about: 'Greek online store.',
        tone: 'Warm, clear and polite.',
        avoid: 'Hype and all caps.',
        examples: ['Welcome to our store.'],
      },
    },
    servedLanguages: ['el', 'en'],
    limits: { ...DEFAULT_BRAND_GUIDE_LIMITS },
    updatedAt: '2026-12-01T10:00:00+02:00',
    updatedBy: { id: 7, name: 'Maria Papadopoulou' },
    ...overrides,
  }
}

export function makeEmptyBrandGuide(overrides: Partial<BrandGuide> = {}): BrandGuide {
  return makeBrandGuide({
    revision: 0,
    formOfAddress: 'formal',
    neverTranslate: [],
    languages: {},
    updatedAt: null,
    updatedBy: null,
    ...overrides,
  })
}

export function makeBrandGuideHistoryEntry(overrides: Partial<BrandGuideHistoryEntry> = {}): BrandGuideHistoryEntry {
  return {
    id: 42,
    revision: 1,
    updatedAt: '2026-12-01T10:00:00+02:00',
    updatedBy: { id: 7, name: 'Maria Papadopoulou' },
    ...overrides,
  }
}

export function makeBrandGuideHistoryList(
  results: BrandGuideHistoryEntry[] = [makeBrandGuideHistoryEntry()],
  overrides: Partial<PaginatedBrandGuideHistoryEntryList> = {},
): PaginatedBrandGuideHistoryEntryList {
  return {
    links: { next: null, previous: null },
    count: results.length,
    totalPages: 1,
    page: 1,
    pageSize: 30,
    pageTotalResults: results.length,
    results,
    ...overrides,
  }
}
