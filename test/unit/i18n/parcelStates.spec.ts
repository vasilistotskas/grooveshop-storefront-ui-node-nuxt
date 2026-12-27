import { expect, it } from 'vitest'
import el from '~~/i18n/locales/el-GR.json'
import en from '~~/i18n/locales/en-US.json'

/**
 * An order has its shipment from the moment it is placed, paid or not, and a shopper
 * reads its state while the order has not left (`useOrderParcel`). Before the courier
 * has the parcel booked the words are true of every such order, and none is of the
 * store's back office.
 */
it.each([
  ['Greek', el, 'Δεν έχει σταλεί ακόμη'],
  ['English', en, 'Not sent yet'],
])('says in %s that a parcel its courier does not know yet was not sent', (_language, { tracking }, words) => {
  expect([tracking.acs.state.pending_creation, tracking.boxnow.state.pending_creation]).toEqual([words, words])
  expect(JSON.stringify(tracking)).not.toMatch(/voucher/i)
})
