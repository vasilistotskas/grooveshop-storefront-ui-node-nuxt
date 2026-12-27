/**
 * What an update of Nuxt UI, or a changed decision, takes from what stores have
 * saved, as the next version of each block it touches: the elements as they
 * were committed against the ones the installed package gives. `generate.ts`
 * adds the steps to `shared/builder/nuxt-ui/upgrades.json`, where they are
 * reviewed and may be corrected until they are released.
 *
 * Only a person can say whether something new took the place of something gone,
 * so there it writes `decide` with the candidates, and whether the pages of
 * before keep their look where a setting is drawn another way when left out, so
 * there it writes `decide` with both defaults. `defineBlock` refuses either.
 * It stops on a loss no step can mend: decide the part back in, or write the
 * step it needs, here and in Django.
 */
import type { UiDrawnValue, UiElementData, UiItemData, UiSettingData } from '../../../shared/builder/nuxt-ui/data.ts'
import type { SettingsPointer, UndecidedStep, UpgradeStep } from '../../../shared/types/builder.ts'

export interface NuxtUiElements {
  groups: Record<string, Record<string, UiSettingData>>
  elements: Record<string, UiElementData>
  /**
   * The choices whose default is in no file of the package (`<type>/<setting>`): a change of one writes no step. Most are
   * the platform's own (`offered.ts`); where a box opens (`side`, `align`) is stated with `content`, a line of `table.txt`.
   */
  noDefaultKnown?: string[]
}

type WrittenStep = UpgradeStep | UndecidedStep
/** By block type, then by the version the steps lead on from. */
export type NuxtUiUpgrades = Record<string, Record<string, WrittenStep[]>>

type Settings = Readonly<Record<string, UiSettingData>>
type Drawn = UiItemData['drawn']
type Shape = Pick<UiItemData, 'settings' | 'drawn' | 'main'> & Partial<Pick<UiElementData, 'parts' | 'slots' | 'only' | 'max'>>

const missing = <T>(of: readonly T[], from: readonly T[]) => of.filter(entry => !from.includes(entry))
/** Every kind that is stored as yes or no. */
const kindOf = ([kind]: UiSettingData): string => ['newTab', 'paidLink'].includes(kind) ? 'boolean' : kind

/** Why a setting may refuse what stores have saved in the one before it, or nothing. A choice's values have steps of their own. */
function narrower([kind, ...was]: UiSettingData, [other, ...is]: UiSettingData): string | undefined {
  if (kind === 'text' && other === 'text') return is[0]! < was[0]! ? `takes ${is[0]} characters, and stores have saved up to ${was[0]}` : undefined
  const numbers = [kind, other].every(each => each === 'number' || each === 'decimal')
  return numbers && (is[0]! > was[0]! || is[1]! < was[1]! || (kind === 'decimal' && other === 'number')) ? 'takes fewer numbers than stores have saved' : undefined
}

const blocksOf = ({ elements }: NuxtUiElements): Record<string, Shape> =>
  Object.fromEntries(Object.entries(elements).flatMap(([type, element]): [string, Shape][] => [[type, element], ...Object.entries(element.items ?? {})]))

export function upgradesOf(before: NuxtUiElements, after: NuxtUiElements, known: NuxtUiUpgrades): NuxtUiUpgrades {
  const problems: string[] = []

  /** A setting, or a part of the style, that went: dropped, unless one of `came` may be what it is called now. */
  const gone = (at: string, came: readonly string[]): WrittenStep => came.length > 0
    ? { do: 'decide', at, between: came }
    : { do: 'drop', at: at as SettingsPointer }

  /** What a node without the setting at `at` draws, where that is not what it drew. For a switch, no default and `false` are the same. */
  const redrawn = (at: string, setting: UiSettingData, was: UiDrawnValue | undefined, is: UiDrawnValue | undefined): WrittenStep[] => {
    const isSwitch = kindOf(setting) === 'boolean'
    const prev = isSwitch ? (was ?? false) : (was ?? null)
    const next = isSwitch ? (is ?? false) : (is ?? null)
    return prev === next ? [] : [{ do: 'decide', at, was: prev, is: next }]
  }

  const settingSteps = (type: string, was: Settings, is: Settings, wasDrawn: Drawn = {}, isDrawn: Drawn = {}, under = ''): WrittenStep[] => {
    const names = Object.keys(is).filter(name => !Object.hasOwn(was, name))
    return Object.entries(was).flatMap(([name, setting]): WrittenStep[] => {
      const at = `${under}/${name}`
      const now = is[name]
      if (!now) {
        const came = names.filter(other => kindOf(is[other]!) === kindOf(setting))
        problems.push(...came.flatMap(other => narrower(setting, is[other]!) ? [`${type}${at} may be ${under}/${other} now, which ${narrower(setting, is[other]!)}`] : []))
        // Whichever took its place may be drawn another way than it was.
        return [gone(at, came.map(other => `${under}/${other}`)), ...came.flatMap(other => redrawn(`${under}/${other}`, setting, wasDrawn[name], isDrawn[other]))]
      }
      if (setting[0] === 'group' && now[0] === 'group') return settingSteps(type, before.groups[setting[1]]!, after.groups[now[1]]!, {}, {}, at)
      // Before the steps of its values: a `set` in its place gives the nodes that have none what they drew.
      if (setting[0] === 'choice' && now[0] === 'choice') {
        const [, ...values] = setting
        const [, ...offered] = now
        const came = missing(offered, values)
        const lost = missing(values, offered)
        // Drawn without the setting now, or with nothing new it could be called: its component's default.
        const mended = lost.filter(value => came.length === 0 || value === isDrawn[name])
        return [
          ...redrawn(at, setting, wasDrawn[name], isDrawn[name]),
          ...(mended.length > 0 ? [{ do: 'map' as const, at: at as SettingsPointer, values: Object.fromEntries(mended.map(value => [value, null])) }] : []),
          ...missing(lost, mended).map(value => ({ do: 'decide' as const, at: `${at}/${value}`, between: came })),
        ]
      }
      if (narrower(setting, now)) problems.push(`${type}${at} ${narrower(setting, now)}`)
      const numbers = [setting[0], now[0]].every(kind => kind === 'number' || kind === 'decimal')
      if (!numbers && kindOf(setting) !== kindOf(now)) return [gone(at, [])]
      return redrawn(at, now, wasDrawn[name], isDrawn[name])
    })
  }

  const stepsOf = (type: string, was: Shape, is: Shape): WrittenStep[] => {
    const parts = missing(is.parts ?? [], was.parts ?? [])
    const places = [...missing(Object.keys(was.slots ?? {}), Object.keys(is.slots ?? {})), ...(was.main && !is.main ? [was.main] : [])]
    if (places.length > 0) problems.push(`${type} has no place any more for what stores put in ${places.join(', ')}`)
    if ((is.max ?? Infinity) < (was.max ?? Infinity) || (is.only && missing(was.only ?? ['any other element'], is.only).length > 0)) problems.push(`${type} takes less than stores have put in it`)
    return [
      ...settingSteps(type, was.settings, is.settings, was.drawn, is.drawn),
      ...missing(was.parts ?? [], is.parts ?? []).map(part => gone(`/style/${part}`, parts.map(other => `/style/${other}`))),
      // A place is a static part of the block, which every stored one has to have.
      ...missing(Object.keys(is.slots ?? {}), Object.keys(was.slots ?? {})).map((slot): UpgradeStep => ({ do: 'part', slot, type: 'element_slot@1', settings: {} })),
    ]
  }

  const now = blocksOf(after)
  const upgrades = structuredClone(known)
  for (const [type, was] of Object.entries(blocksOf(before))) {
    const is = now[type]
    if (!is) {
      problems.push(`${type} is not offered any more, and stores have it on their pages`)
      continue
    }
    const steps = stepsOf(type, was, is)
    if (steps.length > 0) upgrades[type] = { ...upgrades[type], [Object.keys(upgrades[type] ?? {}).length + 1]: steps }
  }
  if (problems.length > 0) throw new Error(`What stores have saved would be lost, and no step mends it:\n${problems.join('\n')}`)
  return upgrades
}
