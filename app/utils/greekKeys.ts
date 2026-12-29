/**
 * The keyboard's letters as a Greek layout types them, key by key. A press
 * says the letter typed (`KeyboardEvent.key`), so Ctrl+Z is Ctrl+ζ for whoever
 * has just written Greek, and a shortcut that knows the Latin letter alone does
 * nothing. The letter and not the key's place (`code`), which on another Latin
 * layout is another letter. The key of Q types no letter in Greek.
 */
const LATIN = 'abcdefghijklmnoprstuvwxyz'
const GREEK = 'αβψδεφγηιξκλμνοπρστθωςχυζ'
const GREEK_KEYS: ReadonlyMap<string, string> = new Map([...LATIN].map((letter, at) => [letter, GREEK[at]!]))

/** Whether a press was on the key of a Latin letter, whichever of the two alphabets it typed. */
export function isLetterKey(event: Pick<KeyboardEvent, 'key'>, letter: string): boolean {
  const typed = event.key.toLowerCase()
  return typed === letter || typed === GREEK_KEYS.get(letter)
}

/** Shortcuts as `defineShortcuts` takes them (`meta_shift_z`), each on a letter under its Greek one too. */
export function withGreekKeys<Shortcut>(shortcuts: Readonly<Record<string, Shortcut>>): Record<string, Shortcut> {
  return Object.fromEntries(Object.entries(shortcuts).flatMap(([keys, shortcut]) => {
    const at = keys.lastIndexOf('_') + 1
    const greek = GREEK_KEYS.get(keys.slice(at))
    return greek ? [[keys, shortcut], [keys.slice(0, at) + greek, shortcut]] : [[keys, shortcut]]
  }))
}
