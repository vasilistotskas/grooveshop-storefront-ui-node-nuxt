import { describe, expect, it } from 'vitest'
import { addressLine, holdsNumber, houseNumberIn, isSameAddress, joinStreetNumber, NO_STREET_NUMBER, splitKnownStreetNumber, splitStreetNumber, streetBeforeNumber, takeNumberOut, withoutRest, withRest } from '~/utils/streetNumber'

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
  // More than one space, or spaces that do not break, are one.
  ['Λεωφ.  Κηφισίας  12  Α', 'Λεωφ. Κηφισίας', '12 Α'],
  ['Ερμού\u{a0}12\u{a0}\u{a0}-\u{202f}14', 'Ερμού', '12 - 14'],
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
  ['40 Εκκλησιών 5', '40 Εκκλησιών', '5'],
  ['17 Νοέμβρη 9', '17 Νοέμβρη', '9'],
  ['2ας Μεραρχίας 14', '2ας Μεραρχίας', '14'],
  ['Οδός 5ου Συντάγματος 3', 'Οδός 5ου Συντάγματος', '3'],
  ['Πλατεία 1821 5', 'Πλατεία 1821', '5'],
  // Greeklish, and addresses abroad.
  ['Street 12', 'Street', '12'],
  ['Ermou 12A', 'Ermou', '12A'],
  ['Leoforos Kifisias 124', 'Leoforos Kifisias', '124'],
  ['Ap. Pavlou 12', 'Ap. Pavlou', '12'],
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
    ['a floor', 'Ερμού 12 ορ. 3'],
    ['a floor', 'Ερμού 12 όροφος Β 3'],
    ['a floor', 'Ερμού 12 ημιώροφος 1'],
    ['a floor', 'Ερμού 12 υπόγειο 1'],
    ['a floor', 'Ermou 12 fl 3'],
    ['a flat', 'Ermou 12 ap. 3'],
    ['a flat and no house number', 'Ermou ap. 3'],
    ['a building', 'Ερμού 12 κτ. 3'],
    ['an office', 'Ερμού 12 γραφ. 3'],
    ['a bell', 'Ερμού 12 κουδούνι 4'],
    ['a door', 'Ερμού 12 πόρτα 3'],
    ['a door', 'Ermou 12 door 3'],
    ['a unit and no house number', 'Ερμού κτίριο Β 3'],
    ['a second place', 'Ερμού 12 Θεσσαλονίκη 5'],
    ['a house number first, as abroad', '12 Main St 3'],
    ['a second address', '12 Ερμού 3'],
    ['a number no name has', 'Οδός 12 Ερμού 3'],
    ['two numbers after a kind of street', 'Οδός 25 7'],
    ['two numbers after a kind of street', 'Πάροδος 3 12'],
    ['a number of four digits', 'Ερμού 1234'],
    ['a number of two letters', 'Ερμού 12ΑΒ'],
    ['three numbers in one', 'Ερμού 12-14-16'],
    ['a letter before the number', 'Ερμού Β12'],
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

/**
 * Django splits a street line too, for a caller that sends one
 * (`split_street_line`, `src/country/address.py`). These are its own cases
 * (`tests/unit/country/test_address_validators.py`): the two never put a
 * different number on the same line.
 */
describe('splitStreetNumber and Django\'s split_street_line', () => {
  it.each([
    ['Ερμού 12', 'Ερμού', '12'],
    ['Κηφισίας 123Α', 'Κηφισίας', '123Α'],
    ['ΕΡΜΟΥ 12', 'ΕΡΜΟΥ', '12'],
    ['Ιπποκράτους 33', 'Ιπποκράτους', '33'],
    ['Main St 12', 'Main St', '12'],
    ['Ermou 12-14', 'Ermou', '12-14'],
    ['Ermou 12/3', 'Ermou', '12/3'],
    ['Ερμού\u{a0}12', 'Ερμού', '12'],
    ['Ερμού\u{202f}12', 'Ερμού', '12'],
    ['Ερμού 12'.normalize('NFD'), 'Ερμού', '12'],
    ['Λεωφ. Κηφισίας 12', 'Λεωφ. Κηφισίας', '12'],
    ['Αγ. Παρασκευής 5', 'Αγ. Παρασκευής', '5'],
    ['Main St. 12', 'Main St.', '12'],
    ['Γ\' Σεπτεμβρίου 12', 'Γ\' Σεπτεμβρίου', '12'],
    ['Παπαδιαμάντη-Καραϊσκάκη 7', 'Παπαδιαμάντη-Καραϊσκάκη', '7'],
    ['28ης Οκτωβρίου 15', '28ης Οκτωβρίου', '15'],
    ['28η Οκτωβρίου 15', '28η Οκτωβρίου', '15'],
    ['28 Οκτωβρίου 15', '28 Οκτωβρίου', '15'],
    ['25ης Μαρτίου 3', '25ης Μαρτίου', '3'],
    ['Οδός 1ης Μαΐου 3', 'Οδός 1ης Μαΐου', '3'],
    ['Οδός 25ης Μαρτίου 3', 'Οδός 25ης Μαρτίου', '3'],
    ['28ΗΣ ΟΚΤΩΒΡΙΟΥ 15', '28ΗΣ ΟΚΤΩΒΡΙΟΥ', '15'],
    ['Ερμού Νο 12', 'Ερμού', '12'],
    ['Ερμού αριθμός 12', 'Ερμού', '12'],
    ['Ερμού αρ. 12', 'Ερμού', '12'],
    ['Ερμού No. 12', 'Ερμού', '12'],
    ['Ermou nr 12', 'Ermou', '12'],
    // A number that is a part of the name, and a letter written apart from its number.
    ['Λεωφόρος 62 Μαρτύρων 100', 'Λεωφόρος 62 Μαρτύρων', '100'],
    ['40 Εκκλησιών 5', '40 Εκκλησιών', '5'],
    ['2ας Μεραρχίας 14', '2ας Μεραρχίας', '14'],
    ['Οδός 5ου Συντάγματος 3', 'Οδός 5ου Συντάγματος', '3'],
    ['17 Νοέμβρη 9', '17 Νοέμβρη', '9'],
    ['Πλατεία 1821 5', 'Πλατεία 1821', '5'],
    ['Ερμού 12 Α', 'Ερμού', '12 Α'],
    // A street whose name ends in a kind of street.
    ['Ιερά Οδός 265', 'Ιερά Οδός', '265'],
    ['ΙΕΡΑ ΟΔΟΣ 28', 'ΙΕΡΑ ΟΔΟΣ', '28'],
    ['Iera Odos 10', 'Iera Odos', '10'],
  ])('both split %j', (line, street, streetNumber) => {
    expect(splitStreetNumber(line)).toEqual({ street, streetNumber })
  })

  // The range is the same number; Django also writes it one way ("12-14").
  it.each(['12 - 14', '12–14', '12—14', '12 / 3'])('both read the range %j as the number', (streetNumber) => {
    expect(splitStreetNumber(`Ερμού ${streetNumber}`)).toEqual({ street: 'Ερμού', streetNumber })
  })

  it.each([
    'Ερμού', '', '12', '12 14', '12 Main Street', '12 Main St', '28 Οκτωβρίου', '32 Οκτωβρίου 5',
    'Ερμού 12, όροφος 3', 'Εγνατίας 12, 546 22', 'Ερμού, Αθήνα 12', 'Ερμού 12Α 3', 'Ερμού 12ος 3',
    'Αρτέμιδος 2 και Κοσμά Αιτωλού 3', 'Ερμού - 12', 'Ερμού / 12',
    'Ερμού \u{661}\u{662}', 'Ερμού \u{ff11}\u{ff12}', 'Ερμού 12²',
    'Ερμού, όροφος 3', 'Ερμού όροφος 3', 'Ερμού ΟΡΟΦΟΣ 3', 'Ερμού οροφ. 2', 'Ερμού ορ. 3', 'Ερμού ισόγειο 1',
    'Ερμού διαμέρισμα 5', 'Ερμού διαμ. 4', 'Ερμού ημιόροφος 2', 'Ermou Floor 3', 'Ερμού υπόγειο 1',
    'Ερμού κτίριο 3', 'Ερμού κτ. 3', 'Ερμού πόρτα 3', 'Ερμού κουδούνι 4', 'Ερμού κουδ. 4', 'Ερμού γραφείο 3',
    'Ερμού γραφ. 3', 'Ermou door 3',
    // Letters written apart and the other spellings of a box.
    'Τ. Θ. 40', 'Τ. Κ. 12', 'Ο. Τ. 5', 'PO-Box 40', 'P.O.Box 40', 'P.O. Box 40', 'Οδός 25', 'Πλατεία 3', 'Ermou fl. 3', 'Ermou Apt 4',
    'Ermou apartment 7', 'Ermou Unit 2', 'Ermou Suite 4', 'Ermou flat 2', 'Ερμού 3ος όροφος 12',
  ])('both leave %j to be asked about', (line) => {
    expect(splitStreetNumber(line)).toBeNull()
  })
})

describe('houseNumberIn', () => {
  it.each([
    ['Ιερά Οδός 265, 2ος όροφος', '265'],
    ['Οδός 25 7', '7'],
    ['Πάροδος 3 12', '12'],
    ['Ερμού 1234', '1234'],
    ['Ερμού 12ΑΒ', '12ΑΒ'],
    ['Ερμού Β12', 'Β12'],
    ['Ερμού 12-14-16', '12-14-16'],
    ['Ερμού 12Α1', '12Α1'],
    ['Ερμού 12 bis', '12'],
    ['Ερμού 12, 2ος όροφος', '12'],
    ['Ερμού 12 ορ. 3', '12'],
    ['Ερμού 12, διαμ. 5', '12'],
    ['Ερμού 12  Α όροφος 3', '12 Α'],
    ['Ερμού\u{a0}12\u{a0}\u{a0}Α όροφος 3', '12 Α'],
  ])('reads the one number %j can mean', (line, streetNumber) => {
    expect(houseNumberIn(line)).toBe(streetNumber)
  })

  it.each([
    ['no number', 'Πλατεία Χωριού'],
    ['a post-office box, its letters apart', 'Τ. Θ. 40'],
    ['a year in the name', 'Πλατεία 1821'],
    ['a date', '28ης Οκτωβρίου'],
    ['a count in the name', 'Λεωφόρος 62 Μαρτύρων'],
    ['a street that is only its number', 'Οδός 25'],
    ['a kilometre', 'Εθνική Οδός χλμ. 12'],
    ['a floor and no house number', 'Ερμού, όροφος 3'],
    ['an ordinal', 'Ερμού 3ος'],
    ['a postcode', 'Ερμού 54621'],
    ['two that could be it', 'Ερμού 12 Θεσσαλονίκη 5'],
    ['a line that starts with a number', '10563 Αθήνα 5'],
  ])('offers nothing for %s: %j', (_why, line) => {
    expect(houseNumberIn(line)).toBe('')
  })
})

describe('addressLine', () => {
  const address = { street: 'Ερμού', streetNumber: '12', addressLine2: '3ος όροφος', zipcode: '10563', city: 'Αθήνα' }

  it('is Django\'s full_address', () => {
    expect(addressLine(address)).toBe('Ερμού 12, 3ος όροφος, 10563 Αθήνα')
    expect(addressLine({ ...address, addressLine2: '' })).toBe('Ερμού 12, 10563 Αθήνα')
  })

  it('leaves out the words of a street without a number', () => {
    expect(addressLine({ ...address, street: 'Πλατεία Χωριού', streetNumber: NO_STREET_NUMBER, addressLine2: null })).toBe('Πλατεία Χωριού, 10563 Αθήνα')
  })

  it('is empty for no address', () => {
    expect(addressLine({ street: '', streetNumber: '', zipcode: '', city: '' })).toBe('')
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

  // Saved from two fields, with the number written in both.
  it.each([
    ['Ερμού 12', '12', 'Ερμού 12'],
    ['Ερμού 12 ορ. 3', '12', 'Ερμού 12 ορ. 3'],
    ['Οδός 25', '25', 'Οδός 25 25'],
    ['Ερμού 12', '14', 'Ερμού 12 14'],
    ['Ερμού 12 Α', '12  Α', 'Ερμού 12 Α'],
  ])('says the number of %j and %j once', (street, streetNumber, line) => {
    expect(joinStreetNumber(street, streetNumber)).toBe(line)
  })
})

describe('takeNumberOut', () => {
  it.each([
    ['Ερμού 12, ορ. 3', '12', 'Ερμού', 'ορ. 3', '12, ορ. 3'],
    ['Οδός 25 7', '7', 'Οδός 25', '', '7'],
    ['Οδός 7 7', '7', 'Οδός 7', '', '7'],
    ['Ερμού 12 όροφος 12', '12', 'Ερμού', 'όροφος 12', '12 όροφος 12'],
    ['Ερμού αρ. 12 ορ. 3', '12', 'Ερμού', 'ορ. 3', '12 ορ. 3'],
    ['12 Ermou', '12', 'Ermou', '', '12'],
  ])('takes %j apart around %j', (line, streetNumber, street, rest, numberAndRest) => {
    expect(takeNumberOut(line, streetNumber)).toEqual({ street, rest, numberAndRest })
  })

  it.each([['Ερμού 12Α', '12'], ['Ερμού', '12'], ['Ερμού 12', '']])('finds in %j no %j', (line, streetNumber) => {
    expect(takeNumberOut(line, streetNumber)).toBeNull()
  })
})

describe('withRest', () => {
  it.each([
    ['ορ. 3', '', 'ορ. 3'],
    ['ορ. 3', null, 'ορ. 3'],
    ['ορ. 3', 'Κτίριο Α', 'ορ. 3, Κτίριο Α'],
    ['ορ. 3', 'Κτίριο Α, Ορ 3', 'Κτίριο Α, Ορ 3'],
    ['ορ. 3', 'ορ. 33', 'ορ. 3, ορ. 33'],
  ])('puts %j before %j once', (rest, addressLine2, held) => {
    expect(withRest(rest, addressLine2)).toBe(held)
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
    ['a floor that is the same number', 'Ερμού 12, όροφος 3', '3'],
    ['a line with a house number of its own', 'Ερμού 12 Βόλος 3', '3'],
  ])('takes nothing from %s', (_why, line, streetNumber) => {
    expect(streetBeforeNumber(line, streetNumber)).toBeNull()
  })
})

describe('splitKnownStreetNumber', () => {
  it.each([
    ['the known number, when it says more than the line alone', 'Ερμού 12 Β1', '12 Β1', 'Ερμού', '12 Β1'],
    ['the known number, whose start the line alone gives to the street', 'Ερμού Α 12', 'Α 12', 'Ερμού', 'Α 12'],
    ['the known number, with a unit in it', 'Ερμού 12 κτ. 3', '12 κτ. 3', 'Ερμού', '12 κτ. 3'],
    ['the known number, where the line alone has two', 'Οδός 25 7', '7', 'Οδός 25', '7'],
    ['the line\'s own number, once it is another', 'Ερμού 14', '7', 'Ερμού', '14'],
    ['the line\'s own number, of which the known one is the end', 'Ερμού 12 Α', 'Α', 'Ερμού', '12 Α'],
  ])('takes %s', (_which, line, known, street, streetNumber) => {
    expect(splitKnownStreetNumber(line, known)).toEqual({ street, streetNumber })
  })

  it('takes no floor for the known number it equals', () => {
    expect(splitKnownStreetNumber('Ερμού 12, όροφος 3', '3')).toBeNull()
  })
})

describe('holdsNumber', () => {
  it.each([
    ['Οδός 25 7', '7', true],
    ['Ερμού 12, 2ος όροφος', '12', true],
    ['Οδός 27', '7', false],
    ['Ερμού 12Α', '12', false],
    ['Ερμού 12  Α όροφος 3', '12 Α', true],
  ])('%j and %j: %s', (line, streetNumber, held) => {
    expect(holdsNumber(line, streetNumber)).toBe(held)
  })
})

describe('withoutRest', () => {
  it.each([
    ['ορ. 3', 'ορ. 3', ''],
    ['ορ. 3', 'ορ. 3, κουδούνι 4', 'κουδούνι 4'],
    ['ορ. 3', 'Κτίριο Α, ορ. 3', 'Κτίριο Α'],
    ['ορ. 3', 'Κτίριο Α, ορ. 3, κουδούνι 4', 'Κτίριο Α, κουδούνι 4'],
    ['8ος όροφος, γραφείο 12', '8ος όροφος, γραφείο 12, κουδούνι 4', 'κουδούνι 4'],
    ['ορ. 3', 'ορ. 33', 'ορ. 33'],
    ['ορ. 3', 'ορ. 3 δεξιά', 'ορ. 3 δεξιά'],
    ['', 'κουδούνι 4', 'κουδούνι 4'],
    ['ορ. 3', null, ''],
  ])('takes %j out of %j', (rest, addressLine2, held) => {
    expect(withoutRest(rest, addressLine2)).toBe(held)
  })
})

describe('isSameAddress', () => {
  it.each([
    ['ΕΡΜΟΥ 14', true],
    ['Ερμού', true],
    ['Σταδίου 12', true],
    ['Σταδίου 5', false],
    ['Ερμούπολης 120', false],
    ['', false],
  ])('%j is "Ερμού 12" corrected: %s', (line, same) => {
    expect(isSameAddress(line, { street: 'Ερμού', streetNumber: '12' })).toBe(same)
  })
})
