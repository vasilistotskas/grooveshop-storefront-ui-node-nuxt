import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('letOrderedCartGo', () => {
  const clean = () => vi.spyOn(useCartStore(), 'cleanCartState').mockResolvedValue(true)
  beforeEach(() => localStorage.clear())

  it('lets the cart go once for an order, and again for the next one', async () => {
    const cleaned = clean()
    await letOrderedCartGo('one')
    await letOrderedCartGo('one')
    expect(cleaned).toHaveBeenCalledOnce()
    await letOrderedCartGo('two')
    expect(cleaned).toHaveBeenCalledTimes(2)
  })

  it('tries again, at the confirmation, while the session has not let go', async () => {
    const cleaned = clean().mockResolvedValueOnce(false)
    await letOrderedCartGo('four')
    await letOrderedCartGo('four')
    await letOrderedCartGo('four')
    expect(cleaned).toHaveBeenCalledTimes(2)
  })

  it('lets it go all the same in a browser that keeps nothing', async () => {
    const cleaned = clean()
    const deny = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    vi.stubGlobal('localStorage', { getItem: deny, setItem: deny })
    await letOrderedCartGo('three')
    expect(cleaned).toHaveBeenCalledOnce()
  })
})
