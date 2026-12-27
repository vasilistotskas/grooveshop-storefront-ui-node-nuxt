import { describe, expect, it } from 'vitest'
import { parseVersionedType, upgradeNode } from '~~/shared/builder/upgrade'
import { builderTranslatedSettings, upgradeNodeTranslations } from '~/utils/builderTranslation'
import { settingAt } from '~/utils/builderWorkingCopy'
import type { BlockDefinition, BuilderNode } from '~~/shared/types/builder'
import cases from '~~/test/fixtures/builder/upgrade-cases.json'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * The shared vectors of the block upgrades: `test/fixtures/builder/upgrade-cases.json`
 * is vendored by Django like `placement-cases.json`. Django runs the steps the
 * catalogue serves on the stored documents, so its runner is held to the same
 * cases, and this side proves each one against the block as it is declared, or
 * against the case's own `block`: steps no block has yet. One node
 * at a time: `upgradeNode` leaves a node's own children to the walk over the
 * document, which is why a case's child stays as it was; the static parts an
 * upgrade makes are the node's own.
 */
interface UpgradeCase {
  name: string
  /** The node's id, which its static parts' ids derive from; `node` when the case does not say. */
  id?: string
  /** What the case is of, for one that is of no real block. */
  block?: Pick<BlockDefinition, 'type' | 'version' | 'translatable' | 'upgrade'>
  before: BuilderNode
  after: BuilderNode
  /** A language's translations of `before`, and what they are of `after`. */
  translations?: Record<string, unknown>
  translationsAfter?: Record<string, unknown>
  /** What they are of each static part the upgrade made, by the part's id. */
  partTranslationsAfter?: Record<string, Record<string, unknown>>
}

/** Real-block cases whose `before` intentionally lacks a required field or holds a value the block refuses. */
const REFUSED_BY_SCHEMA = new Set([
  'hero_slide: a null product is carried as it is',
  'blog_posts_grid: an icon saved as i-<set>:<name> becomes its entry of the list',
  'nav_link: a node with no target stays without one, for the block to refuse',
  'trust_badge: the preset\'s icon, as it was saved, stays',
])

const upgradeCases = cases as unknown as UpgradeCase[]

const definitions = realBlocks
const byType = new Map(definitions.map(definition => [definition.type, definition]))
const definitionOf = (node: BuilderNode) => byType.get(parseVersionedType(node.type)!.type)!
/** The block a case is of. */
const blockOf = ({ block, before }: UpgradeCase) => block ?? definitionOf(before)
const idOf = (upgradeCase: UpgradeCase) => upgradeCase.id ?? 'node'

describe('upgrade-cases.json', () => {
  it('has a case for every block that can be upgraded', () => {
    const covered = new Set(upgradeCases.filter(({ block }) => !block).map(({ before }) => parseVersionedType(before.type)?.type))
    const upgradable = definitions.filter(({ upgrade }) => upgrade).map(({ type }) => type)

    expect(upgradable.filter(type => !covered.has(type))).toEqual([])
  })

  it.each(upgradeCases)('$name', (upgradeCase) => {
    const { before, after } = upgradeCase
    expect(upgradeNode(before, blockOf(upgradeCase), idOf(upgradeCase))).toStrictEqual(after)
  })

  const realCases = upgradeCases.filter(({ block }) => !block)

  it.each(realCases)('parses with the block schema: $name', (upgradeCase) => {
    const { before } = upgradeCase
    const upgraded = upgradeNode(before, blockOf(upgradeCase), idOf(upgradeCase))
    const parsed = definitionOf(upgraded).schema.safeParse(upgraded.settings)
    const expected = !REFUSED_BY_SCHEMA.has(upgradeCase.name)
    expect(parsed.success, parsed.success ? undefined : JSON.stringify(parsed.error.issues)).toBe(expected)

    const madeParts = Object.entries(upgraded.blocks ?? {}).filter(([childId]) => !before.blocks?.[childId])
    for (const [childId, child] of madeParts) {
      const childParsed = definitionOf(child).schema.safeParse(child.settings)
      expect(childParsed.success, `${childId}: ${childParsed.success ? '' : JSON.stringify(childParsed.error.issues)}`).toBe(true)
    }
  })

  const translated = upgradeCases.filter(({ translations }) => translations)

  it.each(translated)('moves the translations: $name', (upgradeCase) => {
    const { before, translations, translationsAfter, partTranslationsAfter } = upgradeCase
    const expected = Object.fromEntries(Object.entries({ [idOf(upgradeCase)]: translationsAfter!, ...partTranslationsAfter })
      .filter(([, entries]) => Object.keys(entries).length > 0))

    expect(upgradeNodeTranslations(before, idOf(upgradeCase), blockOf(upgradeCase), translations!, byType)).toEqual(expected)
  })

  // Why the move is right: a language reads the same text before the upgrade
  // (Django merges the overlay, the storefront upgrades) as after it (the
  // stored node is upgraded, Django merges the moved overlay), in the node
  // and in every part the upgrade made.
  it.each(translated)('leaves a language reading what it read: $name', (upgradeCase) => {
    const { before, translations } = upgradeCase
    const id = idOf(upgradeCase)
    const definition = blockOf(upgradeCase)
    const read = upgradeNode({ ...before, settings: builderTranslatedSettings(before.settings, translations!) }, definition, id)
    const upgraded = upgradeNode(before, definition, id)
    const moved = upgradeNodeTranslations(before, id, definition, translations!, byType)
    const made = Object.keys(upgraded.blocks ?? {}).filter(childId => !before.blocks?.[childId])

    for (const [nodeId, node, readNode] of [[id, upgraded, read] as const, ...made.map(childId => [childId, upgraded.blocks![childId]!, read.blocks![childId]!] as const)]) {
      for (const pointer of (nodeId === id ? definition : definitionOf(node)).translatable) {
        const path = pointer.slice(1).split('/').join('.')
        expect(settingAt(builderTranslatedSettings(node.settings, moved[nodeId] ?? {}), path), `${nodeId}${pointer}`).toEqual(settingAt(readNode.settings, path))
      }
    }
  })
})
