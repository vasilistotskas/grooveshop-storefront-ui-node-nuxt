/**
 * What is stored and sent as the number of a street that has none. Django
 * refuses a home delivery and a saved address without a number, and AADE a
 * receipt, and the courier's voucher prints it after the street: so it is
 * words a courier reads, in Greek whatever the page's language.
 */
export const NO_STREET_NUMBER = 'χωρίς αριθμό'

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
const STREET_THEN_NUMBER = new RegExp(String.raw`^(.+?)[\s,]+${ANNOUNCED}(${HOUSE_NUMBER})$`, 'iu')

/** A name ends as a word does ("Ερμού", "Γεωργίου Α'"), or in a year. */
const NAME_ENDING = /(?:[\p{L}.)'’΄ʹ"»]|\s\d{4})$/u
/** A second part, or a second address: its number is not this street's. */
const MORE_THAN_A_STREET = /[,;]/u

// The word lists are upper case, with no accents and no dots (`wordsOf`).

/** A kind of street, whose number can be its name ("Οδός 25", "Λεωφόρος 62 Μαρτύρων"). */
const STREET_KINDS: ReadonlySet<string> = new Set([
  'ΟΔΟΣ', 'ΛΕΩΦΟΡΟΣ', 'ΛΕΩΦ', 'Λ', 'ΠΛΑΤΕΙΑ', 'ΠΛ', 'ΠΑΡΟΔΟΣ',
  'ODOS', 'LEOFOROS', 'LEOF', 'PLATEIA', 'PLATIA', 'PL', 'PARODOS',
])
/** What else an address line counts ("χλμ 12", "Τ.Θ. 40"): the number right after it is its own. */
const COUNTED_WORDS: ReadonlySet<string> = new Set([
  'ΤΟΜΕΑΣ', 'ΤΕΤΡΑΓΩΝΟ', 'ΟΤ', 'ΧΛΜ', 'ΧΙΛΙΟΜΕΤΡΟ', 'ΤΘ', 'ΘΥΡΙΔΑ', 'ΤΚ',
  'TOMEAS', 'TETRAGONO', 'OT', 'XLM', 'HLM', 'KM', 'BOX', 'TK', 'HIGHWAY', 'ROUTE',
  // A flat's or a floor's, but a name can hold them: "Ap. Pavlou", "Κατ. Ράλλη".
  'AP', 'OR', 'ΚΑΤ',
])
/**
 * A floor, a flat, a door or a bell: a line that holds one, wherever, may end
 * in its number and not in the house's. Django's `UNIT_MARKERS`
 * (`src/country/address.py`) and the other words shoppers write.
 */
const UNIT_WORDS: ReadonlySet<string> = new Set([
  'ΟΡΟΦΟΣ', 'ΟΡΟΦ', 'ΟΡ', 'ΗΜΙΟΡΟΦΟΣ', 'ΗΜΙΩΡΟΦΟΣ', 'ΙΣΟΓΕΙΟ', 'ΥΠΟΓΕΙΟ', 'ΔΙΑΜΕΡΙΣΜΑ', 'ΔΙΑΜ',
  'ΚΤΙΡΙΟ', 'ΚΤΗΡΙΟ', 'ΚΤ', 'ΕΙΣΟΔΟΣ', 'ΠΟΡΤΑ', 'ΚΟΥΔΟΥΝΙ', 'ΓΡΑΦΕΙΟ', 'ΓΡΑΦ', 'ΚΑΤΑΣΤΗΜΑ',
  'OROFOS', 'OROF', 'IMIOROFOS', 'ISOGEIO', 'YPOGEIO', 'DIAMERISMA', 'DIAM',
  'KTIRIO', 'KT', 'EISODOS', 'PORTA', 'KOUDOUNI', 'GRAFEIO', 'GRAF', 'KATASTIMA',
  'FLOOR', 'FL', 'APARTMENT', 'APT', 'FLAT', 'UNIT', 'SUITE', 'BUILDING', 'BLOCK', 'OFFICE', 'DOOR', 'BELL',
])
/** The months a date in a street's name is in ("28ης Οκτωβρίου", "17 Νοέμβρη"). */
const MONTHS: ReadonlySet<string> = new Set([
  'ΙΑΝΟΥΑΡΙΟΥ', 'ΦΕΒΡΟΥΑΡΙΟΥ', 'ΜΑΡΤΙΟΥ', 'ΑΠΡΙΛΙΟΥ', 'ΜΑΙΟΥ', 'ΙΟΥΝΙΟΥ',
  'ΙΟΥΛΙΟΥ', 'ΑΥΓΟΥΣΤΟΥ', 'ΣΕΠΤΕΜΒΡΙΟΥ', 'ΟΚΤΩΒΡΙΟΥ', 'ΝΟΕΜΒΡΙΟΥ', 'ΔΕΚΕΜΒΡΙΟΥ',
  'ΓΕΝΑΡΗ', 'ΦΛΕΒΑΡΗ', 'ΜΑΡΤΗ', 'ΑΠΡΙΛΗ', 'ΜΑΗ', 'ΙΟΥΝΗ', 'ΙΟΥΛΗ', 'ΣΕΠΤΕΜΒΡΗ', 'ΟΚΤΩΒΡΗ', 'ΝΟΕΜΒΡΗ', 'ΔΕΚΕΜΒΡΗ',
  'IANOUARIOU', 'FEVROUARIOU', 'MARTIOU', 'APRILIOU', 'MAIOU', 'IOUNIOU', 'IOULIOU', 'AVGOUSTOU', 'AUGOUSTOU',
  'SEPTEMVRIOU', 'SEPTEMBRIOU', 'OKTOVRIOU', 'OCTOVRIOU', 'OKTOBRIOU', 'NOEMVRIOU', 'NOEMBRIOU', 'NOEMVRI', 'DEKEMVRIOU',
])

const DAY = /^(?:[1-9]|[12]\d|3[01])\p{L}*$/u
const YEAR = /^(?:1[4-9]|20)\d\d$/
/** "2ας Μεραρχίας", "5ου Συντάγματος": the genitive is a name's; a floor is "2ος". */
const GENITIVE_ORDINAL = /^\d{1,3}(?:ΗΣ|ΑΣ|ΟΥ|ΩΝ)$/
/** "62 Μαρτύρων", "40 Εκκλησιών". */
const PLURAL_GENITIVE = /ΩΝ$/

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
 * shoppers write and Django asks an agent for: "12 Α", "12 & 14", a name with
 * a count, an ordinal or a year ("Λεωφόρος 62 Μαρτύρων", "2ας Μεραρχίας",
 * "Πλατεία 1821"), and dates in Latin letters. A postcode stays in the line.
 */
export function splitStreetNumber(line: string): StreetWithNumber | null {
  const [, street, streetNumber] = STREET_THEN_NUMBER.exec(line.normalize('NFC').trim()) ?? []
  if (!street || !streetNumber) return null

  if (!/\p{L}/u.test(street) || !NAME_ENDING.test(street) || MORE_THAN_A_STREET.test(street)) return null
  const words = wordsOf(street)
  const last = words.at(-1)!
  if (STREET_KINDS.has(last) || COUNTED_WORDS.has(last) || !isStreetName(words)) return null

  return { street, streetNumber }
}

/**
 * A street and its number as the one line people write and read, for a field
 * or a page. A street without a number is its name alone.
 */
export function joinStreetNumber(street: string | null | undefined, streetNumber: string | null | undefined): string {
  const number = streetNumber?.trim()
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
  const text = line.trim()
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

/** Whether a line holds a number as words of its own ("Οδός 25 7" holds "7", "Οδός 27" does not). */
export function holdsNumber(line: string, streetNumber: string): boolean {
  const spaced = (text: string) => ` ${text.trim().split(/[\s,;]+/).join(' ')} `
  return spaced(line).includes(spaced(streetNumber))
}

/** "2ος", "3rd": a floor's, not a house's. */
const ORDINAL = /^\d+(?:ΟΣ|ΟΥ|Ο|Η|ΗΣ|ΑΣ|OS|OU|IS|ST|ND|RD|TH)$/

/**
 * The number a line that cannot be split most likely means, to be shown to
 * the shopper and corrected: the only one in it that is not the name's, a
 * unit's, a floor's or a postcode. '' when there is none, or more than one.
 */
export function guessHouseNumber(line: string): string {
  const typed = line.trim().split(/[\s,;]+/)
  const words = typed.map(word => wordsOf(word)[0] ?? '')
  const candidates = typed.filter((_, index) => {
    const word = words[index]!
    const before = words[index - 1] ?? ''
    const owned = [UNIT_WORDS, STREET_KINDS, COUNTED_WORDS].some(owners => owners.has(before))
    return /^\p{L}?\d/u.test(word) && !/^\d{5}$/.test(word) && !ORDINAL.test(word) && !owned && !isInName(words, index)
  })
  return new Set(candidates).size === 1 ? candidates[0]! : ''
}
