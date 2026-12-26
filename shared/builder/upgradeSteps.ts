import type { BuilderNode, BuilderNodeBody, SettingsPointer, UpgradeStep } from '../types/builder'
import { builderIconOf } from './icons'
import { parsePointer } from './pointers'
import { staticChildId } from './staticParts'

/**
 * What each step of a block's `upgrade` does (`UpgradeStep`). The steps are
 * data the catalogue serves, and Django runs the same ones on what is stored
 * (`src/builder/upgrade_steps.py`), both held to
 * `test/fixtures/builder/upgrade-cases.json`: a new version of a block is
 * written here alone, and only a new KIND of step is written in both.
 *
 * A step that finds nothing to work on changes nothing: the setting is then
 * left out, or as it was.
 */
type Settings = Readonly<Record<string, unknown>>

const isRecord = (value: unknown): value is Settings => typeof value === 'object' && value !== null && !Array.isArray(value)
/** Whether a setting has something in it: an empty text has nothing, and `false` and `0` are what somebody chose. */
const holds = (value: unknown): boolean => value !== undefined && value !== ''
const numberOr = (value: unknown, other: number): number => typeof value === 'number' ? value : other

/** The value at `path`, as `[value]`, or `[]` where the settings hold none. */
function held(settings: Settings, [key, ...rest]: readonly string[]): [unknown] | [] {
  if (key === undefined || !Object.hasOwn(settings, key)) return []
  const value = settings[key]
  if (rest.length === 0) return [value]
  return isRecord(value) ? held(value, rest) : []
}

/** `settings` without the key at `path`; an object setting keeps its other keys. */
function without(settings: Settings, [key, ...rest]: readonly string[]): Settings {
  if (key === undefined || !Object.hasOwn(settings, key)) return settings
  if (rest.length > 0) {
    const value = settings[key]
    return isRecord(value) ? { ...settings, [key]: without(value, rest) } : settings
  }
  const { [key]: _, ...kept } = settings
  return kept
}

/** `settings` with `value` at `path`, in objects made on the way; as they were where something else than an object is in the way. */
function withValue(settings: Settings, [key, ...rest]: readonly string[], value: unknown): Settings {
  if (key === undefined) return settings
  if (rest.length === 0) return { ...settings, [key]: value }
  const inner = Object.hasOwn(settings, key) ? settings[key] : {}
  return isRecord(inner) ? { ...settings, [key]: withValue(inner, rest, value) } : settings
}

const at = (settings: Settings, pointer: SettingsPointer) => held(settings, parsePointer(pointer))

/** What the first product rails called their orderings, and what each one sorted by. `featured` was the view count, not an arrangement of the merchant's. */
const FIRST_ORDERINGS: Readonly<Record<string, string>> = { featured: 'mostViewed', newest: 'newest', popular: 'mostLiked', discounted: 'discounted', rating: 'topRated' }

type StepOf<Do extends UpgradeStep['do']> = Extract<UpgradeStep, { do: Do }>
/** Steps that read and write a node's settings alone. `before` is what they were when this version's steps began. */
type SettingsSteps = { [Do in Exclude<UpgradeStep['do'], 'part' | 'artworks'>]: (settings: Settings, step: StepOf<Do>, before: Settings) => Settings }

const SETTINGS_STEPS: SettingsSteps = {
  drop: (settings, step) => without(settings, parsePointer(step.at)),
  rename: (settings, step) => {
    const value = [at(settings, step.to)[0], at(settings, step.at)[0]].find(holds)
    const kept = without(without(settings, parsePointer(step.at)), parsePointer(step.to))
    return value === undefined ? kept : withValue(kept, parsePointer(step.to), value)
  },
  map: (settings, step) => {
    const [value] = at(settings, step.at)
    if (typeof value !== 'string' || !Object.hasOwn(step.values, value)) return settings
    const next = step.values[value]
    return next === null ? without(settings, parsePointer(step.at)) : withValue(settings, parsePointer(step.at), next)
  },
  set: (settings, step) => at(settings, step.at).length > 0 ? settings : withValue(settings, parsePointer(step.at), step.value),

  // An icon was free text: a name of the list of then (`BUILDER_ICONS`) is written as its entry, any other goes.
  icon: (settings) => {
    const { icon, ...kept } = settings
    if (typeof icon !== 'string') return settings
    const listed = builderIconOf(icon)
    return listed ? { ...kept, icon: listed } : kept
  },
  mark: (settings, step, before) =>
    Object.keys(before).some(key => !Object.hasOwn(settings, key)) && settings.image === undefined && !settings.icon ? { ...settings, icon: step.icon } : settings,
  navLink: ({ page, contentPage, route, href, ...kept }) => {
    if (typeof page === 'string') return { ...kept, to: { ref: { kind: 'page', id: page } } }
    if (typeof contentPage === 'string') return { ...kept, to: { ref: { kind: 'contentPage', id: contentPage } } }
    if (typeof route === 'string') return { ...kept, to: { route } }
    return typeof href === 'string' ? { ...kept, to: { href } } : kept
  },
  // `columns` never changed what was drawn: the page size always won.
  productRail: ({ ordering, categoryId, pageSize, columns: _columns, ...kept }, step) => ({
    ...kept,
    products: {
      mode: 'filter',
      ...(typeof categoryId === 'number' && { categories: [categoryId] }),
      ordering: FIRST_ORDERINGS[typeof ordering === 'string' && Object.hasOwn(FIRST_ORDERINGS, ordering) ? ordering : step.ordering],
      limit: Math.min(numberOr(pageSize, step.limit), step.most),
    },
  }),
  blogRail: ({ categoryId, count, pageSize, ...kept }, step) => ({
    ...kept,
    posts: {
      mode: 'filter',
      ...(typeof categoryId === 'number' && { category: categoryId }),
      ordering: 'newest',
      limit: Math.min(numberOr(pageSize, numberOr(count, step.limit)), step.most),
    },
  }),
  productCategories: ({ parentId, limit, ...kept }, step) => ({
    ...kept,
    categories: typeof parentId === 'number'
      ? { mode: 'children', parent: parentId, limit: numberOr(limit, step.limit) }
      : { mode: 'roots', limit: numberOr(limit, step.limit) },
  }),
}

/** A node's body with `parts` as its last children; one it has already stays as it is. */
function withChildren(body: BuilderNodeBody, parts: readonly (readonly [string, BuilderNode])[]): BuilderNodeBody {
  const made = parts.filter(([id]) => !Object.hasOwn(body.blocks ?? {}, id))
  return {
    ...body,
    blocks: { ...body.blocks, ...Object.fromEntries(made) },
    blockOrder: [...(body.blockOrder ?? []), ...made.map(([id]) => id)],
  }
}

/** A static part, made from the settings of the node it names, which leave the node. */
function part(body: BuilderNodeBody, step: StepOf<'part'>, id: string): BuilderNodeBody {
  const { settings } = body
  const taken = [...Object.values(step.settings), ...(step.shownBy ? [step.shownBy] : [])]
  const made: BuilderNode = {
    type: step.type,
    settings: Object.fromEntries(Object.entries(step.settings).flatMap(([to, from]) => at(settings, from).map(value => [to, value]))),
    ...(step.shownBy && at(settings, step.shownBy)[0] !== true && { disabled: true }),
  }
  return withChildren({ ...body, settings: taken.reduce((kept, pointer) => without(kept, parsePointer(pointer)), settings) }, [[staticChildId(id, step.slot), made]])
}

/**
 * The hero carousel's flat lists as slides: the desk's `artworks`, a phone's
 * own at the same positions in `mobileArtworks`, and one `link` for them all.
 * Each is a slide of its picture alone, whose primary button holds the link and
 * no label. Slides that show won over the lists, so with any of them the lists
 * go without a slide. A slide's id is derived from the carousel's, so an
 * upgrade on read draws the same markup on the server and in the browser; a
 * number whose id a hidden slide already has is passed over.
 */
function artworks(body: BuilderNodeBody, id: string): BuilderNodeBody {
  const { artworks, mobileArtworks, link, ...settings } = body.settings
  const [desk, phone] = [artworks, mobileArtworks].map((list): readonly unknown[] => Array.isArray(list) ? list : []) as [readonly unknown[], readonly unknown[]]
  const count = Object.values(body.blocks ?? {}).some(slide => !slide.disabled) ? 0 : Math.max(desk.length, phone.length)
  if (count === 0) return { ...body, settings }

  const slideIds: string[] = []
  for (let number = 1; slideIds.length < count; number++) {
    const slideId = staticChildId(id, `slide${number}`)
    if (!Object.hasOwn(body.blocks ?? {}, slideId)) slideIds.push(slideId)
  }
  return withChildren({ ...body, settings }, slideIds.map((slideId, index) => [slideId, withChildren({ settings: {} }, [
    [staticChildId(slideId, 'primaryButton'), { type: 'button@1', settings: link === undefined ? {} : { to: link } }],
    [staticChildId(slideId, 'secondaryButton'), { type: 'button@1', settings: {} }],
    [staticChildId(slideId, 'image'), {
      type: 'image@1',
      settings: { ...(desk[index] !== undefined && { image: desk[index] }), ...(phone[index] !== undefined && { mobileImage: phone[index] }) },
    }],
  ])] as const).map(([slideId, slide]) => [slideId, { type: 'hero_slide@4', ...slide }] as const))
}

/** Every kind of step, which `defineBlock` holds a declaration to. */
export const UPGRADE_STEPS: readonly string[] = [...Object.keys(SETTINGS_STEPS), 'part', 'artworks']

/** A node's body one version on: `steps`, one after the other. `id` is the node's own, from which its parts' ids derive. */
export function runUpgradeSteps(body: BuilderNodeBody, steps: readonly UpgradeStep[], id: string): BuilderNodeBody {
  return steps.reduce<BuilderNodeBody>((current, step) => {
    if (step.do === 'part') return part(current, step, id)
    if (step.do === 'artworks') return artworks(current, id)
    const run = SETTINGS_STEPS[step.do] as (settings: Settings, step: UpgradeStep, before: Settings) => Settings
    return { ...current, settings: { ...run(current.settings, step, body.settings) } }
  }, body)
}
