import type { BodyUpgrade } from '../types/builder'
import { builderIconOf } from './icons'
import type { BuilderIcon } from './icons'

/**
 * The upgrade from the time an icon setting was free text to its list of then
 * (`BUILDER_ICONS`): a saved name is written as its entry, and one the list
 * does not hold is left out (the setting is optional), so the node passes its
 * schema. Django's port reads the same list (the catalogue's `icons`), so the
 * rest of the set is not looked up here.
 */
export const upgradeIconSetting: BodyUpgrade = ({ settings, ...body }) => {
  const { icon, ...rest } = settings
  if (typeof icon !== 'string') return { ...body, settings }
  const listed = builderIconOf(icon)
  return { ...body, settings: listed ? { ...rest, icon: listed } : rest }
}

/**
 * `upgrade` for a block that needs a mark, an image or an icon
 * (`trust_badge`): when a setting the upgrade left out (an icon off the list,
 * the old picture address) leaves the node with neither, `fallback` (the
 * block's own preset icon) takes its place, so the node still passes its
 * block's rule rather than being left off the page. A node that had no mark
 * before the upgrade is left as it is.
 * Django's port takes the same arguments (`block_upgrades.py`).
 */
export function keepingAMark(upgrade: BodyUpgrade, fallback: BuilderIcon): BodyUpgrade {
  return (body) => {
    const upgraded = upgrade(body)
    const { settings } = upgraded
    const leftOut = Object.keys(body.settings).some(key => !(key in settings))
    const marked = settings.image !== undefined || Boolean(settings.icon)
    return leftOut && !marked ? { ...upgraded, settings: { ...settings, icon: fallback } } : upgraded
  }
}
