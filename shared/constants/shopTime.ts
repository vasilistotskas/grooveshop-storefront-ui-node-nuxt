/**
 * The time zone the shop's dates are written in, wherever the visitor is:
 * Django's `TIME_ZONE` (`src/settings/i18n.py`), one for every store, in which
 * its emails and documents are dated. A store's opening hours name a zone of
 * their own (`shared/utils/businessHours.ts`), which is about them alone.
 */
export const SHOP_TIME_ZONE = 'Europe/Athens'
