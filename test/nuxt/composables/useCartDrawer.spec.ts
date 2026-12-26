import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The cart drawer's shared state: one open flag and the line an add just
 * put in, the same for every caller (the header button, add to cart and
 * the drawer itself).
 */
describe('useCartDrawer', () => {
  beforeEach(() => {
    useCartDrawer().close()
  })

  it('opens with the added line, and opens plain from the header', () => {
    const fromAdd = useCartDrawer()
    fromAdd.show(null, 'Καλώδιο USB-C')

    const elsewhere = useCartDrawer()
    expect(elsewhere.open.value).toBe(true)
    expect(elsewhere.added.value).toBe('Καλώδιο USB-C')

    elsewhere.show(null)
    expect(fromAdd.added.value).toBeNull()
  })

  describe('gives the focus back as it closes', () => {
    /** Closes the drawer the way Reka reports it. */
    function closed(): Event {
      const event = new Event('closeAutoFocus', { cancelable: true })
      useCartDrawer().close()
      useCartDrawer().restoreFocus(event)
      return event
    }
    const page = (html: string) => {
      document.body.innerHTML = html
      return document.querySelector<HTMLElement>('button')!
    }

    afterEach(() => {
      document.body.innerHTML = ''
    })

    it('to the control whose icon was pressed, which had no focus itself (Safari)', () => {
      const button = page('<main id="main-content"><button><i></i></button></main>')
      expect(document.activeElement).toBe(document.body)
      const focus = vi.spyOn(button, 'focus')

      useCartDrawer().show(button.querySelector('i'))
      const event = closed()

      expect(event.defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(button)
      expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
    })

    it('to the first opener when a suggestion was added inside the drawer', () => {
      const button = page('<main id="main-content"><button></button></main><div><button id="inside"></button></div>')

      useCartDrawer().show(button)
      useCartDrawer().show(document.getElementById('inside'), 'Καλώδιο USB-C')
      closed()

      expect(document.activeElement).toBe(button)
    })

    it.each(['gone', 'unknown'])('to the page\'s content when the opener is %s, which takes the focus this once only', (opener) => {
      const button = page('<main id="main-content"><button></button></main>')
      const main = document.getElementById('main-content')!

      useCartDrawer().show(opener === 'gone' ? button : null)
      button.remove()
      closed()

      expect(document.activeElement).toBe(main)
      main.blur()
      expect(main.hasAttribute('tabindex')).toBe(false)
    })

    it('to nothing while it is open: a turned tablet swaps the panel for the sheet', () => {
      const button = page('<main id="main-content"><button></button></main>')
      useCartDrawer().show(button)

      useCartDrawer().restoreFocus(new Event('closeAutoFocus', { cancelable: true }))
      expect(document.activeElement).toBe(document.body)

      closed()
      expect(document.activeElement).toBe(button)
    })
  })

  it('closes for every caller', () => {
    useCartDrawer().show(null)

    useCartDrawer().close()

    expect(useCartDrawer().open.value).toBe(false)
  })
})
