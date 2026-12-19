import { describe, it, expect } from 'vitest'
import { socialProviderIcon } from '~/utils/socialProviders'

describe('socialProviderIcon', () => {
  it.each([
    ['google', 'i-brand-google'],
    ['facebook', 'i-mdi-facebook'],
    ['github', 'i-mdi-github'],
    ['discord', 'i-mdi-discord'],
  ])('draws %s with its brand icon', (id, icon) => {
    expect(socialProviderIcon(id)).toBe(icon)
  })

  it('draws a provider with no mapped icon with the generic sign-in glyph', () => {
    expect(socialProviderIcon('apple')).toBe('i-lucide-log-in')
  })
})
