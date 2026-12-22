/** A street line taken apart: the street's name and its house number. */
export interface StreetWithNumber {
  street: string
  streetNumber: string
}

// "12", "12Α", "12 Α", "12-14", "12 & 14", "12/14". Never four digits: a
// long number is a year in a name ("Πλατεία 1821") or a postcode.
const ONE_NUMBER = String.raw`\d{1,3}(?:\s?\p{L}(?!\p{L}))?['’΄ʹ]?`
const HOUSE_NUMBER = String.raw`${ONE_NUMBER}(?:\s?(?:[-–/&+]|και|kai)\s?(?:${ONE_NUMBER}|\p{L}(?!\p{L})))?`
// The number may be announced ("Ερμού αρ. 12", "Ermou No 12"): the word goes with it.
const ANNOUNCED = String.raw`(?:(?:αρ|αριθ|αριθμός|αριθμος|ar|no|nr|νο)(?:\.\s*|\s+))?`
const STREET_THEN_NUMBER = new RegExp(String.raw`^(.+?)[\s,]+${ANNOUNCED}(${HOUSE_NUMBER})$`, 'iu')

/** A name ends as a word does ("Ερμού", "Γεωργίου Α'"), or in a year. */
const NAME_ENDING = /(?:[\p{L}.)'’΄ʹ"»]|\s\d{4})$/u
/** A second part, or a second address: its number is not this street's. */
const MORE_THAN_A_STREET = /[,;]|\d\p{L}?\s*&/u

/**
 * Words whose number is theirs, not the house's: a kind of street with no
 * name of its own ("Οδός 25", "Πάροδος 3") and the other things an address
 * line counts ("χλμ 12", "όροφος 3", "Τ.Θ. 40"). Upper case, no accents, no dots.
 */
const NUMBERED_WORDS: ReadonlySet<string> = new Set([
  'ΟΔΟΣ', 'ΛΕΩΦΟΡΟΣ', 'ΛΕΩΦ', 'ΠΛΑΤΕΙΑ', 'ΠΛ', 'ΠΑΡΟΔΟΣ', 'ΤΟΜΕΑΣ', 'ΤΕΤΡΑΓΩΝΟ', 'ΟΤ',
  'ODOS', 'LEOFOROS', 'LEOF', 'PLATEIA', 'PLATIA', 'PL', 'PARODOS', 'TOMEAS', 'TETRAGONO', 'OT',
  'ΧΛΜ', 'ΧΙΛΙΟΜΕΤΡΟ', 'ΤΘ', 'ΘΥΡΙΔΑ', 'ΤΚ',
  'XLM', 'HLM', 'KM', 'BOX', 'TK', 'HIGHWAY', 'ROUTE',
  'ΟΡΟΦΟΣ', 'ΔΙΑΜΕΡΙΣΜΑ', 'ΔΙΑΜ', 'ΚΤΙΡΙΟ', 'ΚΤΗΡΙΟ', 'ΕΙΣΟΔΟΣ', 'ΓΡΑΦΕΙΟ', 'ΚΑΤΑΣΤΗΜΑ',
  'OROFOS', 'DIAMERISMA', 'DIAM', 'KTIRIO', 'EISODOS', 'GRAFEIO', 'KATASTIMA',
  'FLOOR', 'APARTMENT', 'APT', 'FLAT', 'UNIT', 'SUITE', 'BUILDING', 'BLOCK', 'OFFICE',
])

function lastWord(name: string): string {
  const word = name.split(/\s+/).at(-1) ?? ''
  return word.normalize('NFD').replace(/[\p{M}.]/gu, '').toUpperCase()
}

/**
 * The house number at the end of a street line, taken apart from the
 * street's name, or null when the line does not clearly end in one: the
 * line is then left exactly as it is. A browser holds a street and its
 * number as one line, and HTML has no autofill token for a house number.
 *
 * What stays in the name: a number at its start or inside it
 * ("28ης Οκτωβρίου", "Λεωφόρος 62 Μαρτύρων"), a year, a postcode, a number
 * that belongs to the word before it (`NUMBERED_WORDS`), and any line that
 * holds more than one street and one number.
 */
export function splitStreetNumber(line: string): StreetWithNumber | null {
  const [, street, streetNumber] = STREET_THEN_NUMBER.exec(line.trim()) ?? []
  if (!street || !streetNumber) return null

  if (!/\p{L}/u.test(street) || !NAME_ENDING.test(street) || MORE_THAN_A_STREET.test(street)) return null
  if (NUMBERED_WORDS.has(lastWord(street))) return null
  // "Ερμού 12 Β 3": what is left ends in a number of its own, unless that
  // number is part of the street ("Οδός 25 3").
  const [, earlierName] = STREET_THEN_NUMBER.exec(street) ?? []
  if (earlierName && !NUMBERED_WORDS.has(lastWord(earlierName))) return null

  return { street, streetNumber }
}
