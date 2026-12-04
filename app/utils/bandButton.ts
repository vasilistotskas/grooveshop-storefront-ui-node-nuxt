/**
 * What a band's heading row draws its "see all" button with where the
 * merchant leaves a setting out (`useButtonElement`): `PageSection/Band`'s
 * small neutral button, outlined, or solid on the ink band;
 * `PageSection/BandBold`'s accent text link. A colour or style the merchant
 * chose draws over it; one left to the band keeps the band's own look
 * (`ButtonElement.ownLook`).
 */
export function bandButtonLook(surface: 'default' | 'muted' | 'inverted' | undefined, look?: 'bold'): ButtonElementLook {
  if (look === 'bold') return { color: 'secondary', variant: 'link', size: 'md' }
  return { color: 'neutral', variant: surface === 'inverted' ? 'solid' : 'outline', size: 'sm' }
}
