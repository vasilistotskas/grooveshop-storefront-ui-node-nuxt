import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearBuilderRecovery, keepBuilderRecovery, readBuilderRecovery } from '~/utils/builderRecovery'

/** A browser storage, as `localStorage` behaves. */
function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    getItem: key => items.get(key) ?? null,
    key: index => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key)
    },
    setItem: (key, value) => {
      items.set(key, value)
    },
  }
}

const heroParts = (imageSettings: Record<string, unknown> = {}) => ({
  blocks: {
    'hero-primaryButton': { type: 'button@1', settings: {} },
    'hero-secondaryButton': { type: 'button@1', settings: {} },
    'hero-image': { type: 'image@1', settings: imageSettings },
  },
  blockOrder: ['hero-primaryButton', 'hero-secondaryButton', 'hero-image'],
})

const recovery = {
  revision: 4,
  copy: { draft: { sections: { hero: { type: 'hero_banner@5', settings: { heading: 'Γεια' }, ...heroParts() } }, order: ['hero'] }, i18n: {} },
  keptAt: '2026-11-02T15:00:00.000Z',
}

describe('the recovery copy', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
  })

  it('keeps a document\'s unsaved changes per store and document, and gives them back', () => {
    keepBuilderRecovery('shop.test', 'template:home', recovery)

    expect(readBuilderRecovery('shop.test', 'template:home')).toEqual(recovery)
    expect(readBuilderRecovery('other.test', 'template:home')).toBeUndefined()
    expect(readBuilderRecovery('shop.test', 'page:about')).toBeUndefined()
  })

  it('gives a contact page kept before its form was a section that section, or its first save would be refused', () => {
    keepBuilderRecovery('shop.test', 'template:contact', { ...recovery, copy: { draft: { sections: {}, order: [] }, i18n: {} } })

    expect(readBuilderRecovery('shop.test', 'template:contact')?.copy.draft).toEqual({ sections: { contact_form: { type: 'contact_form@1', settings: {} } }, order: ['contact_form'] })
  })

  it('brings a copy an older build kept up to this build\'s blocks, its translations with them', () => {
    keepBuilderRecovery('shop.test', 'template:home', {
      ...recovery,
      copy: {
        draft: { sections: { hero: { type: 'hero_banner@1', settings: { title: 'Γεια' } } }, order: ['hero'] },
        i18n: { en: { hero: { '/title': 'Hello' } } },
      },
    })

    expect(readBuilderRecovery('shop.test', 'template:home')?.copy).toEqual({
      draft: { sections: { hero: { type: 'hero_banner@5', settings: { heading: 'Γεια' }, ...heroParts() } }, order: ['hero'] },
      i18n: { en: { hero: { '/heading': 'Hello' } } },
    })
  })

  it('leaves out settings a block removed, and their translations, while keeping the rest', () => {
    keepBuilderRecovery('shop.test', 'template:home', {
      ...recovery,
      copy: {
        draft: {
          sections: {
            hero: {
              type: 'hero_banner@3',
              settings: {
                heading: 'Γεια',
                image: 12,
                imageUrl: 'https://example.com/banner.jpg',
                mobileImageUrl: 'https://example.com/banner-m.jpg',
                imageAlt: 'Πανό',
              },
            },
          },
          order: ['hero'],
        },
        i18n: { en: { hero: { '/heading': 'Hello', '/imageAlt': 'Banner' } } },
      },
    })

    expect(readBuilderRecovery('shop.test', 'template:home')?.copy).toEqual({
      draft: { sections: { hero: { type: 'hero_banner@5', settings: { heading: 'Γεια' }, ...heroParts({ image: 12 }) } }, order: ['hero'] },
      i18n: { en: { hero: { '/heading': 'Hello' } } },
    })
  })

  it('offers no copy of a block newer than this build knows', () => {
    keepBuilderRecovery('shop.test', 'template:home', {
      ...recovery,
      copy: { draft: { sections: { hero: { type: 'hero_banner@99', settings: {} } }, order: ['hero'] }, i18n: {} },
    })

    expect(readBuilderRecovery('shop.test', 'template:home')).toBeUndefined()
  })

  it('forgets them', () => {
    keepBuilderRecovery('shop.test', 'template:home', recovery)

    clearBuilderRecovery('shop.test', 'template:home')

    expect(readBuilderRecovery('shop.test', 'template:home')).toBeUndefined()
  })

  it.each(['not json', JSON.stringify({ revision: 'x' }), JSON.stringify({ ...recovery, copy: { draft: { sections: {}, order: ['gone'] }, i18n: {} } })])(
    'reads nothing from a stored value it cannot use (%s)',
    (stored) => {
      localStorage.setItem('builder-recovery:shop.test:template:home', stored)

      expect(readBuilderRecovery('shop.test', 'template:home')).toBeUndefined()
    },
  )

  it('keeps nothing, and throws nothing, where the browser refuses storage', () => {
    vi.stubGlobal('localStorage', { ...memoryStorage(), setItem: () => {
      throw new DOMException('quota', 'QuotaExceededError')
    }, getItem: () => {
      throw new DOMException('denied', 'SecurityError')
    } })

    expect(() => keepBuilderRecovery('shop.test', 'template:home', recovery)).not.toThrow()
    expect(readBuilderRecovery('shop.test', 'template:home')).toBeUndefined()
  })
})
