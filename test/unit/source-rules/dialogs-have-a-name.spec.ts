import { describe, it, expect, beforeAll } from 'vitest'
import { APP, appLabel, boundAttribute, sfcTemplate, vueFiles, walkElements } from '../../helpers/sourceText'
import type { ElementNode } from '../../helpers/sourceText'

/**
 * A Nuxt UI dialog has an accessible name.
 *
 * `UModal`, `USlideover` and `UDrawer` name their dialog from the `title`
 * prop or the `#title` slot. Two ways lose it, and neither shows on screen:
 *
 * - no title at all: they render an empty, hidden title, so the dialog is
 *   announced as just "dialog", with no warning;
 * - a `#header` slot: it replaces the header that holds the title, so the
 *   `title` prop is never rendered (webside's search, 2026-12-23).
 *
 * A dialog that draws its own header uses `#title`, `#actions` and
 * `:close`, or `#content`, where the component renders the title hidden.
 */

const DIALOG = /^(?:Lazy)?U(?:Modal|Slideover|Drawer)$/

interface Dialog { label: string, node: ElementNode }

/** A dialog written as a tag, or chosen by `<component :is>`. */
function isDialog(node: ElementNode): boolean {
  return DIALOG.test(node.tag)
    || (node.tag === 'component' && /\bU(?:Modal|Slideover|Drawer)\b/.test(boundAttribute(node, 'is') ?? ''))
}

const slotsOf = (node: ElementNode): string[] => node.children.flatMap(child =>
  child.type === 1 && child.tag === 'template'
    ? child.props.flatMap(prop => (prop.type === 7 && prop.name === 'slot' && prop.arg?.type === 4 ? [prop.arg.content] : []))
    : [])

const hasTitle = (node: ElementNode): boolean =>
  boundAttribute(node, 'title') !== undefined
  || node.props.some(prop => prop.type === 6 && prop.name === 'title' && Boolean(prop.value?.content))
  || slotsOf(node).includes('title')

let dialogs: Dialog[]

beforeAll(() => {
  dialogs = []
  for (const file of vueFiles(APP)) {
    walkElements(sfcTemplate(file), (node) => {
      if (isDialog(node)) dialogs.push({ label: `${appLabel(file)}:${node.loc.start.line} <${node.tag}>`, node })
    })
  }
})

describe('dialogs', () => {
  it('are read in both designs, the dynamic ones included', () => {
    expect(dialogs.length).toBeGreaterThan(40)
    expect(dialogs.some(dialog => dialog.label.startsWith('components/variants/webside/'))).toBe(true)
    expect(dialogs.some(dialog => dialog.node.tag === 'component')).toBe(true)
  })

  it('each have a title', () => {
    expect(dialogs.filter(({ node }) => !hasTitle(node)).map(dialog => dialog.label)).toEqual([])
  })

  it('never replace the header that holds it', () => {
    const replaced = dialogs.filter(({ node }) => {
      const slots = slotsOf(node)
      return slots.includes('header') && !slots.includes('content')
    })
    expect(replaced.map(dialog => dialog.label)).toEqual([])
  })
})
