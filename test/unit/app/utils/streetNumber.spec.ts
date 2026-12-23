import { describe, expect, it } from 'vitest'
import { joinStreetNumber, NO_STREET_NUMBER, splitStreetNumber, streetBeforeNumber } from '~/utils/streetNumber'

/** A line, and the street and the number it is taken apart into. */
const LINES = [
  // Every shape a house number takes.
  ['Ερμού 12', 'Ερμού', '12'],
  ['Ερμού 12Α', 'Ερμού', '12Α'],
  ['Ερμού 12 Α', 'Ερμού', '12 Α'],
  ['Ερμού 12α', 'Ερμού', '12α'],
  ['Ερμού 12Α\'', 'Ερμού', '12Α\''],
  ['Ερμού 12-14', 'Ερμού', '12-14'],
  ['Ερμού 12 - 14', 'Ερμού', '12 - 14'],
  ['Ερμού 12 & 14', 'Ερμού', '12 & 14'],
  ['Ερμού 12 και 14', 'Ερμού', '12 και 14'],
  ['Ερμού 12/14', 'Ερμού', '12/14'],
  ['Ερμού 12Α-14Β', 'Ερμού', '12Α-14Β'],
  ['Ερμού 12-Α', 'Ερμού', '12-Α'],
  ['Ερμού, 12', 'Ερμού', '12'],
  ['Ερμού,12Α', 'Ερμού', '12Α'],
  ['  Ερμού   12  ', 'Ερμού', '12'],
  // The word that announces the number goes with it.
  ['Ερμού αρ. 12', 'Ερμού', '12'],
  ['ΕΡΜΟΥ ΑΡΙΘΜΟΣ 12', 'ΕΡΜΟΥ', '12'],
  ['Ermou No 12', 'Ermou', '12'],
  // Greek addresses.
  ['Λεωφόρος Κηφισίας 124', 'Λεωφόρος Κηφισίας', '124'],
  ['Λ. Συγγρού 350', 'Λ. Συγγρού', '350'],
  ['ΕΛ. ΒΕΝΙΖΕΛΟΥ 45Β', 'ΕΛ. ΒΕΝΙΖΕΛΟΥ', '45Β'],
  ['Αγίου Δημητρίου 7', 'Αγίου Δημητρίου', '7'],
  ['Βασιλέως Γεωργίου Α\' 15', 'Βασιλέως Γεωργίου Α\'', '15'],
  ['Ερμού & Αιόλου 3', 'Ερμού & Αιόλου', '3'],
  ['Πλατεία Συντάγματος 4', 'Πλατεία Συντάγματος', '4'],
  // A number in the name stays there; the house number after it moves.
  ['28ης Οκτωβρίου 15', '28ης Οκτωβρίου', '15'],
  ['28 Οκτωβρίου 15Α', '28 Οκτωβρίου', '15Α'],
  ['3ης Σεπτεμβρίου 56', '3ης Σεπτεμβρίου', '56'],
  ['Λεωφόρος 62 Μαρτύρων 100', 'Λεωφόρος 62 Μαρτύρων', '100'],
  ['Πλατεία 1821 5', 'Πλατεία 1821', '5'], // Greeklish, and addresses abroad.
  ['Street 12', 'Street', '12'],
  ['Ermou 12A', 'Ermou', '12A'],
  ['Leoforos Kifisias 124', 'Leoforos Kifisias', '124'],
  ['25is Martiou 8', '25is Martiou', '8'],
  ['Ag. Ioannou 33-35', 'Ag. Ioannou', '33-35'],
  ['Tsimiski 12 kai 14', 'Tsimiski', '12 kai 14'],
  ['Hauptstraße 12b', 'Hauptstraße', '12b'],
] as const

describe('splitStreetNumber', () => {
  it.each(LINES)('moves the number out of %j', (line, street, streetNumber) => {
    expect(splitStreetNumber(line)).toEqual({ street, streetNumber })
  })

  it.each([
    ['no number', 'Ερμού'],
    ['an empty line', ''],
    ['a number at the start of the name', '28ης Οκτωβρίου'],
    ['a number at the start of the name', '28 Οκτωβρίου'],
    ['a number at the start of the name', '25ης Μαρτίου'],
    ['a number at the start of the name', '3is Septemvriou'],
    ['a number inside the name', 'Λεωφόρος 62 Μαρτύρων'],
    ['a number before the street, as abroad', '12 rue de Rivoli'],
    ['a year', 'Πλατεία 1821'],
    ['a year', 'Ηρώων 1940'],
    ['a year', 'Plateia 1821'],
    ['a postcode', 'Ερμού 54621'],
    ['a postcode', 'Ερμού 546 21'],
    ['a postcode', '546 21'],
    ['a postcode after the number', 'Ερμού 12, 546 21'],
    ['a postcode after the city', 'Ερμού 12, Αθήνα 10563'],
    ['nothing left for the name', '12'],
    ['nothing left for the name', '12 Α'],
    ['nothing left for the name', '12-14'],
    ['nothing left for the name', '3. 12'],
    ['a street that is only its number', 'Οδός 25'],
    ['a street that is only its number', 'ΛΕΩΦΌΡΟΣ 62'],
    ['a street that is only its number', 'Πλατεία 3'],
    ['a lane\'s own number', 'Ερμού Πάροδος 3'],
    ['a kilometre', 'Παλαιά Εθνική Οδός Αθηνών Κορίνθου χλμ. 12'],
    ['a post-office box', 'Τ.Θ. 40'],
    ['a post-office box', 'PO Box 40'],
    ['a floor', 'Ερμού 12 όροφος 3'],
    ['a flat', 'Ερμού 12, διαμ. 5'],
    ['a flat', 'Ermou 12 apt 5'],
    ['an ordinal', 'Ερμού 3ος'],
    ['a building\'s part after a comma', 'Ερμού 12, κτίριο Β 3'],
    ['two numbers', 'Ερμού 12 14'],
    ['two numbers', 'Ερμού 12 Β 3'],
    ['three numbers', 'Ερμού 12 Α 3 Β 5'],
    ['two addresses', 'Ερμού 12 & Αιόλου 3'],
    ['a number joined to the name', 'Ερμού12'],
    ['a dangling separator', 'Ερμού # 12'],
  ])('leaves a line with %s as it is: %j', (_why, line) => {
    expect(splitStreetNumber(line)).toBeNull()
  })
})

describe('joinStreetNumber', () => {
  // A saved address is shown as one line and taken apart again when edited.
  it.each(LINES)('gives back a line that comes apart the same way: %j', (_line, street, streetNumber) => {
    expect(splitStreetNumber(joinStreetNumber(street, streetNumber))).toEqual({ street, streetNumber })
  })

  // storefront #767's addresses, as the shopper typed them.
  it.each(['Ερμού 12', 'Ερμού 12Α', 'Ερμού 12-14', '25ης Μαρτίου 5', 'Λεωφ. Κηφισίας 100-102'])('keeps %j letter for letter', (line) => {
    const parts = splitStreetNumber(line)!

    expect(joinStreetNumber(parts.street, parts.streetNumber)).toBe(line)
  })

  it.each([
    ['a street that has none', 'Πλατεία Χωριού', NO_STREET_NUMBER],
    ['a number not known', 'Πλατεία Χωριού', ''],
    ['a number never stored', 'Πλατεία Χωριού', undefined],
  ])('is the street alone for %s', (_why, street, streetNumber) => {
    expect(joinStreetNumber(street, streetNumber)).toBe('Πλατεία Χωριού')
  })

  it('is empty for no address', () => {
    expect(joinStreetNumber(undefined, null)).toBe('')
  })
})

describe('streetBeforeNumber', () => {
  it.each([
    ['Οδός 25 7', '7', 'Οδός 25'],
    ['Πάροδος 3, Β1', 'Β1', 'Πάροδος 3'],
  ])('takes the number of %j that is known to be %j', (line, streetNumber, street) => {
    expect(streetBeforeNumber(line, streetNumber)).toBe(street)
  })

  it.each([
    ['a line that ends in another number', 'Οδός 25 17', '7'],
    ['a line without it', 'Οδός 25', '7'],
    ['nothing before it', '7', '7'],
    ['no known number', 'Οδός 25 7', ''],
  ])('takes nothing from %s', (_why, line, streetNumber) => {
    expect(streetBeforeNumber(line, streetNumber)).toBeNull()
  })
})
