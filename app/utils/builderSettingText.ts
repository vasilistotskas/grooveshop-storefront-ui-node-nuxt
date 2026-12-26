import el from '~/builder/labels/el.json'

type Messages = Readonly<Record<string, unknown>>

const isMessages = (value: unknown): value is Messages => typeof value === 'object' && value !== null

/** The node at `parts` of the label messages, `undefined` when there is none. */
function at(messages: Messages, parts: readonly string[]): unknown {
  return parts.reduce<unknown>((node, part) => (isMessages(node) ? node[part] : undefined), messages)
}

/**
 * The label key of what a setting is called (`label`), or of its help line
 * (`help`), in the settings form of a block of `type`: the block's own
 * (`blocks.<type>.settings.<path>.<text>`) when the block has one, else the one
 * every block with that setting shares (`settings.<path>.<text>`), else none.
 *
 * A setting name is shared by every block that has it (`icon` is a posts
 * band's tile and a menu link's mark alike), so a line that is true of
 * one block only is written under that block, where no other block reads it
 * (2026-11-13: the posts band's icon line showed on the footer columns), and so
 * is a name that means something else there (a person's `name`, an icon's).
 * Read off the default language's file, which `labels.spec.ts` keeps in step
 * with the other.
 */
export function builderSettingTextKey(type: string, path: string, text: 'label' | 'help'): string | undefined {
  const parts = path.split('.')
  const own = ['blocks', type, 'settings', ...parts, text]
  if (typeof at(el, own) === 'string') return own.join('.')
  const shared = ['settings', ...parts, text]
  return typeof at(el, shared) === 'string' ? shared.join('.') : undefined
}
