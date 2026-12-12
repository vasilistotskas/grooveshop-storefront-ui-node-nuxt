import type { BodyUpgrade } from '../types/builder'

/**
 * Version 2 of a menu link (`page`, `contentPage`, `route` or `href`, exactly
 * one) to version 3 (`to`, the builder's one link setting): a page type and a
 * content page become the record link that names them, a route and an
 * external URL are the same link under the new name. A node that names none
 * is left without `to`, so its block refuses it as it refused it before.
 * Django's port takes the same steps (`block_upgrades.py`).
 */
export const upgradeNavLinkTarget: BodyUpgrade = ({ settings, ...body }) => {
  const { page, contentPage, route, href, ...kept } = settings
  const to = typeof page === 'string'
    ? { ref: { kind: 'page', id: page } }
    : typeof contentPage === 'string'
      ? { ref: { kind: 'contentPage', id: contentPage } }
      : typeof route === 'string'
        ? { route }
        : typeof href === 'string' ? { href } : undefined
  return { ...body, settings: to ? { ...kept, to } : kept }
}
