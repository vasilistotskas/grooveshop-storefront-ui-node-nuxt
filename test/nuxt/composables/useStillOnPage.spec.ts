import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { RouteLocationNormalized } from 'vue-router'
import { setTenant } from '~~/test/helpers/tenant'

/** Whether a page that wants to move its shopper still has them. */
const target = () => navigationTargetOf(useNuxtApp())
const at = (path: string) => useRouter().resolve(path) as unknown as RouteLocationNormalized

describe('useStillOnPage', () => {
  beforeEach(async () => {
    setTenant()
    await useRouter().push('/contact?step=1')
    target().stay()
  })
  afterEach(() => target().stay())

  it.each([
    ['nothing is on its way', undefined, true],
    ['the page changes its own query', '/contact?step=2', true],
    ['another page is on its way', '/search', false],
  ])('while %s: %s', (_case, heading, answer) => {
    const still = useStillOnPage()
    if (heading) target().start(at(heading))

    expect(still()).toBe(answer)
  })

  it('is over once the router has landed elsewhere, though the page is still drawn', async () => {
    const still = useStillOnPage()
    await useRouter().push('/search')
    target().stay()

    expect(still()).toBe(false)
  })
})
