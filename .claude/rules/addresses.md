---
paths:
  - "app/components/Form/StreetInput.vue"
  - "app/components/Checkout/{DeliveryAddress,DocumentChoice}.vue"
  - "app/components/variants/webside/Checkout/{DeliveryAddress,DocumentChoice}.vue"
  - "app/components/Storefront/Account/{Address*,Business}.vue"
  - "app/components/variants/webside/Storefront/Account/{Address*,Business}.vue"
  - "app/composables/{useAddressForm,useUserAddress,useBusinessProfile,useAcsAddressSuggestion,useAcsAddressValidation}.ts"
  - "app/utils/streetNumber.ts"
  - "test/fixtures/streetLines.ts"
  - "app/components/Address/Card.vue"
  - "app/components/variants/webside/Address/Card.vue"
  - "app/components/Checkout/{SavedAddresses,ReviewSummary}.vue"
  - "app/components/variants/webside/Checkout/SavedAddresses.vue"
  - "app/components/Storefront/Account/OrderDetail.vue"
  - "app/components/variants/webside/Storefront/Account/OrderDetail.vue"
  - "app/components/variants/webside/Order/Card.vue"
  - "app/composables/useCheckoutForm.ts"
---

# Street and number (`FormStreetInput`)

Read this before you change an address field or anything that prints an address.

## One field, two values

Every address form (checkout, invoice, address book, wholesale profile) has one field for the street line,
in every design: browsers hold "Ερμού 12Α" as one line, and HTML has no token for a house number. The API
keeps two values, and so does the form state.

- `FormStreetInput` draws the label, input and error, and splits the line into `street` and `streetNumber`
  on every change (`splitStreetNumber`, `app/utils/streetNumber.ts`, the one split).
- Any white space reads as one space (`singleSpaced`). The input takes both fields' length
  (`STREET_LINE_MAX_LENGTH`), so a paste is never cut before splitting. The schema limits each part.
- Nothing on screen is rewritten while it is typed.
- Schemas, order bodies and Django's field errors keep both names. An error on the number shows on this
  field (`number-name`).
- A page prints an address through `joinStreetNumber` or `addressLine`, an order's too. Both leave the
  stored `NO_STREET_NUMBER` words out, which are for the courier. Never print Django's
  `fullAddress` or join the two by hand.

## The split

It follows Django's `split_street_line` (`src/country/address.py`). A floor, flat or bell in the line, or a
second number that is not part of the name ("28ης Οκτωβρίου", "Λεωφόρος 62 Μαρτύρων"), is never taken apart:
a wrong number sends the parcel elsewhere, and nothing on the form would show it.

- `test/unit/app/utils/streetNumber.spec.ts` holds Django's cases. Change a rule on both sides.
- `test/fixtures/streetLines.ts` is the table of lines and parts. Add the line that surprised you.

## A line with no readable number

Examples: "Ερμού 12, 2ος όροφος", "Οδός 25 7", "Πλατεία Χωριού". The number stays blank, the rule refuses it,
and the field asks.

- With a digit in the line it offers a number input, filled when the line can mean only one number, the one
  right after the street's name (`houseNumberIn`). A line that starts with a number, a distance and anything
  after a unit's word are never guessed.
- It also offers a box for a street with no number. The box stores `NO_STREET_NUMBER` ("χωρίς αριθμό"),
  because Django refuses a blank number and the voucher prints it. It shows only while that is what is sent,
  and an answer goes with the line it was about.
- The question appears once the line is left. After Tab or a phone's "next" has moved focus, the number input
  takes it back unless the shopper pressed, typed or had the line filled since.
- A number that came with an address stays while the line still ends in it (`splitKnownStreetNumber`).

## What follows the number

A number found inside the line leaves the street. What follows it ("Ερμού 12 ορ. 3") moves to the second
address line, before what is there, once the shopper leaves the field (`v-model:address-line2` with
`address-line2-name`: checkout delivery address and address book).

- The invoice address and wholesale profile have no second line in the API, so there it stays with the
  number ("12 ορ. 3") and the number input holds all of it.
- A number corrected in that input replaces the old one in the line and keeps what follows.
- What the field put on the second line it takes back when the line is cleared or autofilled, has another
  such text, or has neither the street nor the number it had (`isSameAddress`; anything else is a
  correction). The shopper's own words stay (`withoutRest`).
- A form that keeps the line longer than it draws the field keeps what was moved (`v-model:moved-rest`: the
  checkout's `formState.movedRest`, never sent).
- An address saved with the number in both fields and picked without an edit is sent with it once
  (`sayNumberOnce`), and the delivery step judges the address as sent (`deliveryStreetOf`,
  `billingStreetOf`).
- The courier look-up gets street and number alone (`streetForLookup`). Applying its suggestion puts what
  was left out on the second line.
- A server-drawn form clears the saved number when the street was typed before hydration
  (`useKeepTypedBeforeHydration`): that field holds the whole line.
