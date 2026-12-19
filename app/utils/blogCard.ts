/**
 * The pictures of webside's two blog cards. Each card reads its picture as the
 * size asked of Media Stream and as its `aspect-ratio`, and the loading
 * skeleton that stands in for the card reads the same numbers, so a list keeps
 * its height when the cards arrive (#669).
 */

/** The phone card's picture: landscape 16:10. */
export const WEBSIDE_PHONE_CARD_PICTURE = { width: 576, height: 360 } as const

/** The desktop card's picture. */
export const WEBSIDE_DESKTOP_CARD_PICTURE = { width: 376, height: 247 } as const
