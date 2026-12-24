/**
 * What is stored and sent as the number of a street that has none. Django
 * refuses a home delivery and a saved address without a number, and AADE a
 * receipt, and the courier's voucher prints it after the street: so it is
 * words a courier reads, in Greek whatever the page's language.
 */
export const NO_STREET_NUMBER = 'χωρίς αριθμό'

/** The most characters Django takes for the number of an invoice's address and of a wholesale profile's. */
export const STREET_NUMBER_MAX_LENGTH = 50

/** The most characters Django takes for a street. */
export const STREET_MAX_LENGTH = 255

/** The longest line a street and its number make, the space between them included. */
export const STREET_LINE_MAX_LENGTH = STREET_MAX_LENGTH + 1 + STREET_NUMBER_MAX_LENGTH

/** A street line taken apart: the street's name and its house number. */
export interface StreetWithNumber {
  street: string
  streetNumber: string
}

// "12", "12Α", "12 Α", "12-14", "12 & 14", "12/14". Never four digits: a
// long number is a year in a name ("Πλατεία 1821") or a postcode.
const ONE_NUMBER = String.raw`\d{1,3}(?:\s?\p{L}(?!\p{L}))?['’΄ʹ]?`
// The dashes a phone types in a range ("12–14") are Django's too.
const HOUSE_NUMBER = String.raw`${ONE_NUMBER}(?:\s?(?:[-‐‑‒–—−/&+]|και|kai)\s?(?:${ONE_NUMBER}|\p{L}(?!\p{L})))?`
// The number may be announced ("Ερμού αρ. 12", "Ermou No 12"): the word goes with it.
const ANNOUNCED = String.raw`(?:(?:αρ|αριθ|αριθμός|αριθμος|ar|no|nr|νο)(?:\.\s*|\s+))?`
/** A house number at the start of a text, its letter or its second part written apart included; "12 δ." is a 12 and an abbreviation. */
const STARTS_WITH_NUMBER = new RegExp(String.raw`^${HOUSE_NUMBER}(?=$|[\s,;])`, 'iu')
/** "κ" written apart: the number's letter, or «κύριος» and «και» before a word. */
const ENDS_IN_KAPPA = /\s[κk]$/iu
const STREET_THEN_NUMBER = new RegExp(String.raw`^(.+?)[\s,]+${ANNOUNCED}(${HOUSE_NUMBER})$`, 'iu')

/** A name ends as a word does ("Ερμού", "Γεωργίου Α'"), or in a year. */
const NAME_ENDING = /(?:[\p{L}.)'’΄ʹ"»]|\s\d{4}(?:-\d{2,4})?)$/u
/** A second part, or a second address: its number is not this street's. */
const MORE_THAN_A_STREET = /[,;]/u

// The word lists are upper case, with no accents and no dots (`wordsOf`).

/** A kind of street, whose number can be its name ("Οδός 25", "Λεωφόρος 62 Μαρτύρων"). */
const STREET_KINDS: ReadonlySet<string> = new Set([
  'ΟΔΟΣ', 'ΛΕΩΦΟΡΟΣ', 'ΛΕΩΦ', 'Λ', 'ΠΛΑΤΕΙΑ', 'ΠΛ', 'ΠΑΡΟΔΟΣ', 'ΕΟ',
  'ODOS', 'LEOFOROS', 'LEOF', 'PLATEIA', 'PLATIA', 'PL', 'PARODOS', 'EO',
])
/** What else an address line counts ("χλμ 12", "Τ.Θ. 40"): the number right after it is its own. */
const COUNTED_WORDS: ReadonlySet<string> = new Set([
  'ΤΟΜΕΑΣ', 'ΤΕΤΡΑΓΩΝΟ', 'ΟΤ', 'ΧΛΜ', 'ΧΙΛΙΟΜΕΤΡΟ', 'ΤΘ', 'ΘΥΡΙΔΑ', 'ΤΚ', 'ΣΤΡΑΤΟΠΕΔΟ',
  'TOMEAS', 'TETRAGONO', 'OT', 'XLM', 'HLM', 'KM', 'BOX', 'TK', 'HIGHWAY', 'ROUTE', 'STRATOPEDO',
  // A flat's, a gate's or a shop's, but a name can hold them: "Ap. Pavlou", "Κατ. Ράλλη", "Πύλη Αξιού".
  'AP', 'OR', 'ΚΑΤ', 'ΠΥΛΗ', 'ΣΚΑΛΑ', 'ΚΛΙΜΑΚΙΟ', 'ΜΑΓΑΖΙ', 'ΜΠΛΟΚ', 'POBOX', 'PO-BOX',
])
/** Streets whose whole name ends in a kind of street: the number after one is the house's ("Ιερά Οδός 265"). */
const STREETS_NAMED_WITH_A_KIND: ReadonlyArray<readonly string[]> = [['ΙΕΡΑ', 'ΟΔΟΣ'], ['IERA', 'ODOS']]
/** A distance along a road: the number before it is its own ("23 χλμ"). */
const DISTANCES: ReadonlySet<string> = new Set(['ΧΛΜ', 'ΧΙΛΙΟΜΕΤΡΟ', 'XLM', 'HLM', 'KM'])
/**
 * A floor, a flat, a door or a bell: a line that holds one, wherever, may end
 * in its number and not in the house's. Django's `UNIT_MARKERS`
 * (`src/country/address.py`) and the other words shoppers write.
 */
const UNIT_WORDS: ReadonlySet<string> = new Set([
  'ΟΡΟΦΟΣ', 'ΟΡΟΦ', 'ΟΡ', 'ΗΜΙΟΡΟΦΟΣ', 'ΗΜΙΩΡΟΦΟΣ', 'ΙΣΟΓΕΙΟ', 'ΥΠΟΓΕΙΟ', 'ΔΙΑΜΕΡΙΣΜΑ', 'ΔΙΑΜ',
  'ΚΤΙΡΙΟ', 'ΚΤΗΡΙΟ', 'ΚΤ', 'ΕΙΣΟΔΟΣ', 'ΠΟΡΤΑ', 'ΚΟΥΔΟΥΝΙ', 'ΚΟΥΔ', 'ΓΡΑΦΕΙΟ', 'ΓΡΑΦ', 'ΚΑΤΑΣΤΗΜΑ',
  'OROFOS', 'OROF', 'IMIOROFOS', 'ISOGEIO', 'YPOGEIO', 'DIAMERISMA', 'DIAM',
  'KTIRIO', 'KT', 'EISODOS', 'PORTA', 'KOUDOUNI', 'KOUD', 'GRAFEIO', 'GRAF', 'KATASTIMA',
  'FLOOR', 'FL', 'APARTMENT', 'APT', 'FLAT', 'UNIT', 'SUITE', 'BUILDING', 'BLOCK', 'OFFICE', 'DOOR', 'BELL',
])
/** The unit words a letter can count ("Β όροφος"), as no other. */
const FLOOR_WORDS: ReadonlySet<string> = new Set(['ΟΡΟΦΟΣ', 'ΟΡΟΦ', 'ΟΡ', 'OROFOS', 'OROF', 'FLOOR', 'FL'])
/** The months a date in a street's name is in ("28ης Οκτωβρίου", "17 Νοέμβρη"). */
const MONTHS: ReadonlySet<string> = new Set([
  'ΙΑΝΟΥΑΡΙΟΥ', 'ΦΕΒΡΟΥΑΡΙΟΥ', 'ΜΑΡΤΙΟΥ', 'ΑΠΡΙΛΙΟΥ', 'ΜΑΙΟΥ', 'ΙΟΥΝΙΟΥ',
  'ΙΟΥΛΙΟΥ', 'ΑΥΓΟΥΣΤΟΥ', 'ΣΕΠΤΕΜΒΡΙΟΥ', 'ΟΚΤΩΒΡΙΟΥ', 'ΝΟΕΜΒΡΙΟΥ', 'ΔΕΚΕΜΒΡΙΟΥ',
  'ΓΕΝΑΡΗ', 'ΦΛΕΒΑΡΗ', 'ΜΑΡΤΗ', 'ΑΠΡΙΛΗ', 'ΜΑΗ', 'ΙΟΥΝΗ', 'ΙΟΥΛΗ', 'ΣΕΠΤΕΜΒΡΗ', 'ΟΚΤΩΒΡΗ', 'ΝΟΕΜΒΡΗ', 'ΔΕΚΕΜΒΡΗ',
  'IANOUARIOU', 'FEVROUARIOU', 'MARTIOU', 'APRILIOU', 'MAIOU', 'IOUNIOU', 'IOULIOU', 'AVGOUSTOU', 'AUGOUSTOU',
  'SEPTEMVRIOU', 'SEPTEMBRIOU', 'OKTOVRIOU', 'OCTOVRIOU', 'OKTOBRIOU', 'NOEMVRIOU', 'NOEMBRIOU', 'NOEMVRI', 'DEKEMVRIOU',
])

const DAY = /^(?:[1-9]|[12]\d|3[01])\p{L}*$/u
const YEAR = /^(?:1[4-9]|20)\d\d(?:-\d{2,4})?$/
/** "2ας Μεραρχίας", "5ου Συντάγματος": the genitive is a name's; a floor is "2ος". */
const GENITIVE_ORDINAL = /^\d{1,3}(?:ΗΣ|ΑΣ|ΟΥ|ΩΝ)$/
/** "62 Μαρτύρων", "40 Εκκλησιών". */
const PLURAL_GENITIVE = /ΩΝ$/

/** A text as it is read: one plain space wherever it has white space, a space that does not break included. */
export function singleSpaced(text: string): string {
  return text.trim().replace(/\s+/g, ' ')
}

/** A line's words as the lists above are written. */
function wordsOf(line: string): string[] {
  return line.normalize('NFD').replace(/[\p{M}.]/gu, '').toUpperCase().split(/[\s,;]+/).filter(Boolean)
}

/** Whether the number at `index` is a part of the street's name, by what stands around it. */
function isInName(words: readonly string[], index: number): boolean {
  const word = words[index]!
  const next = words[index + 1]
  if (index > 0 && YEAR.test(word)) return true
  if (next === undefined) return false
  if (DAY.test(word) && MONTHS.has(next)) return true
  const opensName = index === 0 || STREET_KINDS.has(words[index - 1]!)
  return opensName && (GENITIVE_ORDINAL.test(word) || (/^\d{1,3}$/.test(word) && PLURAL_GENITIVE.test(next)))
}

/**
 * Whether a street's words end so that the number after them is not the
 * house's: in a kind of street ("Οδός 25"), or in a word that counts
 * something else, its letters written apart included ("Τ. Θ. 40").
 */
function countsWhatFollows(words: readonly string[]): boolean {
  if (STREETS_NAMED_WITH_A_KIND.some(name => name.every((word, index) => words.at(index - name.length) === word))) return false
  let letters = 0
  while (letters < words.length && words.at(-1 - letters)!.length === 1) letters++
  const last = letters > 1 ? words.slice(-letters).join('') : words.at(-1) ?? ''
  return STREET_KINDS.has(last) || COUNTED_WORDS.has(last)
}

/** A street's name alone: no unit in it, and no number that is not the name's own. */
function isStreetName(words: readonly string[]): boolean {
  return !words.some((word, index) => UNIT_WORDS.has(word) || (/\d/.test(word) && !isInName(words, index)))
}

/**
 * The house number at the end of a street line, taken apart from the
 * street's name, or null when the line does not clearly end in one: a wrong
 * number sends the parcel elsewhere, so it is asked for, never guessed.
 *
 * The rules are Django's (`split_street_line`, `src/country/address.py`):
 * what one side splits the other never splits differently, and a line with a
 * unit in it or a second number is refused by both. This side also reads what
 * shoppers write and Django asks an agent for: "12 & 14", "12 και 14" and
 * dates in Latin letters. A postcode stays in the line.
 */
export function splitStreetNumber(line: string): StreetWithNumber | null {
  const [, street, streetNumber] = STREET_THEN_NUMBER.exec(singleSpaced(line.normalize('NFC')).replace(/[\s,;.]+$/, '')) ?? []
  if (!street || !streetNumber) return null

  if (!/\p{L}/u.test(street) || !NAME_ENDING.test(street) || MORE_THAN_A_STREET.test(street)) return null
  const words = wordsOf(street)
  if (countsWhatFollows(words) || !isStreetName(words)) return null

  return { street, streetNumber }
}

/** Whether a street holds its own house number, as one saved from two fields with the number in both. */
function saysItsNumber(street: string, streetNumber: string): boolean {
  return (splitStreetNumber(street)?.streetNumber ?? houseNumberIn(street)) === streetNumber
}

/**
 * A street and its number as they are sent: the number once, and what follows
 * it in the street ("Ερμού 12 ορ. 3" with "12") apart. The one line they make
 * is the same (`joinStreetNumber`); only an address saved with the number in
 * both, and picked without an edit, changes.
 */
export function sayNumberOnce(street: string, streetNumber: string): { street: string, streetNumber: string, rest: string, numberAndRest: string } {
  const number = singleSpaced(streetNumber)
  const taken = number && saysItsNumber(street, number) ? takeNumberOut(street, number) : null
  return { street, streetNumber, rest: '', numberAndRest: streetNumber, ...taken }
}

/**
 * A street and its number as the one line people write and read, for a field
 * or a page. A street without a number is its name alone, and one stored with
 * its number in it ("Ερμού 12" and "12", from when a form had two fields) says
 * it once.
 */
export function joinStreetNumber(street: string | null | undefined, streetNumber: string | null | undefined): string {
  const number = singleSpaced(streetNumber ?? '')
  if (street && number && saysItsNumber(street, number)) return street.trim()
  return [street?.trim(), number === NO_STREET_NUMBER ? '' : number].filter(Boolean).join(' ')
}

/**
 * An address as the one line a page prints it in, as Django's `full_address`
 * writes it ("Ερμού 12, 3ος όροφος, 10563 Αθήνα"), without the words stored
 * for a street that has no number: they are for the courier.
 */
export function addressLine(address: {
  street?: string | null
  streetNumber?: string | null
  addressLine2?: string | null
  zipcode?: string | null
  city?: string | null
}): string {
  const join = (parts: Array<string | null | undefined>, separator: string) =>
    parts.map(part => part?.trim()).filter(Boolean).join(separator)
  return join([
    joinStreetNumber(address.street, address.streetNumber),
    address.addressLine2,
    join([address.zipcode, address.city], ' '),
  ], ', ')
}

/**
 * The street of a line that ends in a number known apart, or null when it
 * does not end in it: "Οδός 25 7" is street "Οδός 25" for an address stored
 * with number "7", though nothing in the line alone says so. Null too when
 * what is left holds a unit or a house number of its own: the number at the
 * end is then a floor's that happens to be the same.
 */
export function streetBeforeNumber(line: string, streetNumber: string): string | null {
  const text = singleSpaced(line)
  if (!streetNumber || !text.endsWith(streetNumber)) return null
  const rest = text.slice(0, -streetNumber.length)
  if (!/[\s,]$/.test(rest)) return null
  const street = rest.replace(/[\s,]+$/, '')
  const words = wordsOf(street)
  // "Οδός 25": the number after a kind of street is its name.
  const name = STREET_KINDS.has(words.at(-2) ?? '') ? words.slice(0, -1) : words
  return isStreetName(name) ? street || null : null
}

/**
 * A line taken apart for an address whose number is `known` (a saved one's,
 * '' for none): the known number is the better one when it says more than the
 * line alone does ("12 κτ. 3").
 */
export function splitKnownStreetNumber(line: string, known: string): StreetWithNumber | null {
  const parts = splitStreetNumber(line)
  if (parts && parts.streetNumber.length >= known.length) return parts
  const street = streetBeforeNumber(line, known)
  return street ? { street, streetNumber: known } : parts
}

/** A word of a line: as typed, where it starts, and as the lists above are written. */
interface LineWord {
  text: string
  start: number
  word: string
}

function lineWords(line: string): LineWord[] {
  return [...line.matchAll(/[^\s,;]+/g)].map(({ 0: typed, index }) => {
    // "Ερμού 12.": the dot closes the line, not the number.
    const text = /\d/.test(typed) ? typed.replace(/\.+$/, '') : typed
    return { text, start: index, word: wordsOf(text)[0] ?? '' }
  })
}

/** "2ος", "3rd": a floor's, not a house's. */
const ORDINAL = /^\d+(?:ΟΣ|ΟΥ|Ο|Η|ΗΣ|ΑΣ|OS|OU|IS|ST|ND|RD|TH)$/

/**
 * The words of a line that can be its house number: not the name's own, a
 * floor's or a unit's, nor anything after a unit's word, nor a distance, a
 * postcode or a telephone.
 */
function houseNumbersOf(line: readonly LineWord[]): LineWord[] {
  const words = line.map(({ word }) => word)
  const spacedPostcode = /^\d{3} \d{2}$/.test(words.slice(-2).join(' ')) ? words.length - 2 : words.length
  return line.filter(({ word }, index) => {
    return /^\p{L}?\d/u.test(word)
      && !/^\d{5,}$/.test(word)
      && index < spacedPostcode
      // "45/2ος" is a number and a floor in one word: its second part is no house's.
      && !word.split(/[-‐‑‒–—−/&+]/u).some(part => ORDINAL.test(part))
      && !isInName(words, index)
      && !countsWhatFollows(words.slice(0, index))
      && !DISTANCES.has(words[index + 1] ?? '')
      && !words.slice(0, index).some(earlier => UNIT_WORDS.has(earlier))
  })
}

/** The house number a text starts with, whole ("12 Α, όροφος 3"), or undefined. */
function numberAtStart(text: string): string | undefined {
  const whole = STARTS_WITH_NUMBER.exec(text)?.[0]
  if (!whole || !ENDS_IN_KAPPA.test(whole)) return whole
  const next = wordsOf(text.slice(whole.length))[0]
  return next && !/\d/.test(next) && !UNIT_WORDS.has(next) ? whole.replace(ENDS_IN_KAPPA, '') : whole
}

/**
 * A number as it is sent, apart from what follows it with its separator ("7
 * όροφος 2": "7" and " όροφος 2"). A number the rules cannot read ("1234",
 * "12ΑΒ") is its first word; no `number` for a text whose first word holds no
 * digit.
 */
export function numberAndTail(text: string): { number: string, tail: string } {
  const number = numberAtStart(text) ?? /^[^\s,;]*\d[^\s,;]*/.exec(text)?.[0] ?? ''
  return { number, tail: number ? text.slice(number.length) : '' }
}

/**
 * The house number of a line that cannot be split, or '' when it is not
 * certain which it is: the only one the line can mean, right after the
 * street's name. A line that starts with a number is never read: it is a name
 * written in a way no list has ("28 Οκτ.", "40 Ekklision"), or an address from
 * abroad, whose number comes first.
 */
export function houseNumberIn(line: string): string {
  const text = singleSpaced(line)
  const all = lineWords(text)
  const words = all.map(({ word }) => word)
  if (/^\d+\p{L}?$/u.test(words[0] ?? '') && !ORDINAL.test(words[0]!) && !isInName(words, 0)) return ''

  const [number, ...others] = houseNumbersOf(all)
  if (!number) return ''
  // "12 Α", "12 - 14": what belongs to the number though it is written apart.
  const whole = numberAtStart(text.slice(number.start)) ?? number.text
  const end = number.start + whole.length
  if (others.some(({ start }) => start >= end)) return ''
  // "12 Β όροφος" can be 12 Β or the second floor; "12 Β όροφος 3" is 12 Β.
  const [next, afterNext] = all.filter(({ start }) => start >= end)
  if (/\s\p{L}['’΄ʹ]?$/u.test(whole) && next && FLOOR_WORDS.has(next.word) && !/\d/.test(afterNext?.word ?? '')) return ''
  const index = all.indexOf(number)
  const before = words[index - 1]
  if (before === undefined) return ''
  const followsName = !/\d/.test(before) || isInName(words, index - 1) || STREET_KINDS.has(words[index - 2] ?? '')
  return followsName ? whole : ''
}

/** Where a number stands in a line as words of its own ("Οδός 25 7" holds "7", "Οδός 27" does not), or -1. */
function numberStart(line: string, streetNumber: string): number {
  const starts: number[] = []
  for (let at = line.indexOf(streetNumber); streetNumber && at >= 0; at = line.indexOf(streetNumber, at + 1)) {
    if (/(?:^|[\s,;])$/.test(line.slice(0, at)) && /^\.*(?:$|[\s,;])/.test(line.slice(at + streetNumber.length))) starts.push(at)
  }
  const houses = new Set(houseNumbersOf(lineWords(line)).map(({ start }) => start))
  return starts.find(start => houses.has(start)) ?? starts.at(-1) ?? -1
}

/** Whether a line holds a number as words of its own. */
export function holdsNumber(line: string, streetNumber: string): boolean {
  return numberStart(singleSpaced(line), streetNumber) >= 0
}

/** A word that only announces the number after it: it goes with the number. */
const ENDS_ANNOUNCING = /[\s,]+(?:(?:αρ|αριθ|αριθμός|αριθμος|ar|no|nr|νο)\.?|#)$/iu

/**
 * A line taken apart around the house number it holds, or null when it does
 * not hold it: the street before the number, what follows it (`rest`, "ορ. 3")
 * and the two as typed (`numberAndRest`, "12, ορ. 3"). A line that starts with
 * its number is the street after it.
 */
export function takeNumberOut(line: string, streetNumber: string): { street: string, rest: string, numberAndRest: string } | null {
  const text = singleSpaced(line)
  const start = numberStart(text, streetNumber)
  if (start < 0) return null
  const street = text.slice(0, start).replace(/[\s,;]+$/, '').replace(ENDS_ANNOUNCING, '')
  const rest = text.slice(start + streetNumber.length).replace(/^[\s,;.]+/, '')
  if (!street) return { street: rest, rest: '', numberAndRest: streetNumber }
  return { street, rest, numberAndRest: rest ? text.slice(start) : streetNumber }
}

/**
 * The second line of an address without a text that was put there
 * (`withRest`), when it is still there as it was put, and the shopper's own
 * words as they are.
 */
export function withoutRest(rest: string, addressLine2: string | null | undefined): string {
  const held = addressLine2 ?? ''
  const at = rest ? held.indexOf(rest) : -1
  const before = held.slice(0, at)
  const after = held.slice(at + rest.length)
  if (at < 0 || !/(?:^|,\s*)$/.test(before) || !/^\s*(?:$|,)/.test(after)) return held
  return [before.replace(/,\s*$/, ''), after.replace(/^\s*,\s*/, '')].filter(part => part.trim()).join(', ')
}

/** Whether a line still says the street or the house number of an address: it is that address corrected, not another. */
export function isSameAddress(line: string, address: { street: string, streetNumber: string }): boolean {
  const spaced = (text: string) => ` ${wordsOf(text).join(' ')} `
  return [address.street, address.streetNumber].some(part => spaced(line).includes(spaced(part)))
}

/**
 * The street and the house number alone, for a look-up by someone else (the
 * courier's address check). A floor, a flat or a bell can be in either of
 * them while the shopper types, or in an address saved so: it is `rest`.
 */
export function streetForLookup(street: string, streetNumber: string): { street: string, streetNumber: string, rest: string } {
  const once = sayNumberOnce(street, streetNumber)
  const words = lineWords(once.street)
  const unit = words.findIndex(({ word }, index) => index > 0
    && (UNIT_WORDS.has(word) || (ORDINAL.test(word) && !isInName(words.map(each => each.word), index))))
  const nameEnd = unit < 0 ? once.street.length : words[unit]!.start
  const number = once.streetNumber === NO_STREET_NUMBER ? '' : singleSpaced(once.streetNumber)
  const alone = numberAtStart(number) ?? number.split(/[\s,;]/, 1)[0]!
  return {
    street: once.street.slice(0, nameEnd).replace(/[\s,;]+$/, ''),
    streetNumber: alone,
    rest: [once.street.slice(nameEnd), once.rest, number.slice(alone.length).replace(/^[\s,;.]+/, '')].filter(Boolean).join(', '),
  }
}

/** A text the street's field put on the second address line, and the address it came with. */
export interface MovedRest {
  rest: string
  from: { street: string, streetNumber: string }
}

/**
 * The second line of an address with `next` on it in place of what was put
 * there before (`moved`), and what to remember of it. No `next` only takes
 * the last one back.
 */
export function replaceRest(next: MovedRest | null, moved: MovedRest | null, addressLine2: string | null | undefined): { addressLine2: string, moved: MovedRest | null } {
  const held = addressLine2 ?? ''
  const own = withoutRest(moved?.rest ?? '', held)
  if (!next) return { addressLine2: own, moved: null }
  // There already, as it was put: it keeps its place among the shopper's own words.
  if (next.rest === moved?.rest && own !== held) return { addressLine2: held, moved: next }
  const line = withRest(next.rest, own)
  return { addressLine2: line, moved: line === own ? null : next }
}

/** What follows a street's number, put before what the second line of the address holds, once. */
export function withRest(rest: string, addressLine2: string | null | undefined): string {
  const held = addressLine2?.trim() ?? ''
  const spaced = (text: string) => ` ${wordsOf(text).join(' ')} `
  if (spaced(held).includes(spaced(rest))) return held
  return [rest, held].filter(Boolean).join(', ')
}
