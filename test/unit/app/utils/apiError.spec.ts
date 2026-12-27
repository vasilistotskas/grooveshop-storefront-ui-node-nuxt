import { describe, expect, it } from 'vitest'
import { apiErrorBodyOf, apiFieldErrorsOf, describeApiErrorWith, isAborted, openAfter, wasRefused } from '~/utils/apiError'
import { SESSION_REPLACED, UNREADABLE_ANSWER } from '~~/shared/constants'
import { IDEMPOTENCY_IN_FLIGHT } from '~~/shared/constants/orderRefusals'

const MESSAGES: Record<string, string> = {
  'error.default': 'Σφάλμα',
  'error.server': 'Κάτι πήγε στραβά από τη δική μας πλευρά.',
  'error.rejected': 'Το αίτημα δεν έγινε δεκτό.',
  'error.rate_limited': 'Πολλές αιτήσεις.',
  'error.unanswered.title': 'Το ελέγχουμε ακόμα',
  'error.unanswered.description': 'Μπορεί να ολοκληρώθηκε.',
  'error.unanswered.payment_page': 'Η σελίδα πληρωμής αργεί.',
  'error.unanswered.read': 'Δεν έγινε καμία παραγγελία.',
  'errors.codes.must_have_purchased': 'Μόνο για προϊόντα που αγόρασες.',
}
const i18n = { t: (key: string) => MESSAGES[key] ?? key, te: (key: string) => key in MESSAGES }
const describe_ = (error: unknown, title?: string) => describeApiErrorWith(error, i18n, { title })

/** A forwarded Django body: `error.data` is the body. */
const forwarded = (status: number, data: unknown) => ({ status, data })
/** An allauth flow's error: its body sits under the wrapper the allauth routes throw. */
const allAuthThrown = (status: number, data: unknown) => ({ status, data: { statusCode: status, statusMessage: 'Bad Request', data } })

describe('apiErrorBodyOf', () => {
  it('reads Django\'s body at error.data', () => {
    const body = { detail: 'No.', code: 'nope' }

    expect(apiErrorBodyOf(forwarded(400, body))).toEqual(body)
  })

  it('reads an allauth body from under the wrapper its routes throw', () => {
    const body = { status: 400, errors: [{ code: 'invalid', message: 'No.', param: 'email' }] }

    expect(apiErrorBodyOf(allAuthThrown(400, body))).toEqual(body)
  })

  it.each([
    ['a `data` key', { detail: 'No.', data: { status: 'x' } }],
    // Shaped like an allauth body inside, but Django's: no wrapper around it.
    ['a `data` object with a numeric `status`', { detail: 'No.', code: 'nope', data: { status: 400 } }],
  ])('does not unwrap a Django body that merely has %s', (_case, body) => {
    expect(apiErrorBodyOf(forwarded(400, body))).toEqual(body)
  })

  it.each([
    ['an error with no body', { status: 502, data: undefined }],
    ['an HTML error page', { status: 502, data: '<html>Bad gateway</html>' }],
    ['a network failure', new TypeError('Failed to fetch')],
    ['null', null],
  ])('finds no body in %s', (_label, error) => {
    expect(apiErrorBodyOf(error)).toBeUndefined()
  })
})

describe('a call that ended in 504', () => {
  /** As ofetch rejects: the error names the request's method. */
  const timedOut = (method?: string) => ({ status: 504, data: { status: 504 }, options: { method } })

  it.each(['POST', 'delete'])('tells a %s as still being checked, over the caller\'s own headline', (method) => {
    const described = describeApiErrorWith(timedOut(method), i18n, { title: 'Η πληρωμή απέτυχε', reason: 'x', fallback: 'x' })

    expect(described).toEqual({ title: 'Το ελέγχουμε ακόμα', description: 'Μπορεί να ολοκληρώθηκε.', fieldErrors: [], status: 504, serverFault: true, unanswered: true })
  })

  it.each([
    '/api/cart/quote',
    '/api/giftcard/check',
    '/api/orders/withdrawal/lookup?x=1',
    '/api/shipping/acs/address-validation',
    '/api/products/favourites/favourites-by-products',
    '/api/builder/publish/check',
  ])('says of %s, which only asks, that nothing was done, under the caller\'s headline', (request) => {
    const asked = { ...timedOut('POST'), request }
    const told = { title: 'Τίτλος', description: 'Δεν έγινε καμία παραγγελία.', fieldErrors: [], status: 504, serverFault: true }

    expect(describeApiErrorWith(asked, i18n, { title: 'Τίτλος', fallback: 'x' })).toEqual(told)
    // As `useApi` hands it on: an error of its own, with the call's as its cause.
    expect(describeApiErrorWith({ status: 504, cause: asked }, i18n, { title: 'Τίτλος' })).toEqual(told)
  })

  it.each(['/api/orders', '/api/orders/withdrawal', '/api/cart/items', '/api/builder/publish'])('still says of %s that it may have gone through', (request) => {
    expect(describeApiErrorWith({ ...timedOut('POST'), request }, i18n)).toMatchObject({ unanswered: true, description: 'Μπορεί να ολοκληρώθηκε.' })
  })

  it('says of one that opens a payment page only that it is slow', () => {
    expect(describeApiErrorWith(timedOut('POST'), i18n, { opensPayment: true }).description).toBe('Η σελίδα πληρωμής αργεί.')
  })

  it.each([
    ['a read', timedOut('GET')],
    ['a read that names no method', timedOut()],
    ['a write that failed otherwise', { ...timedOut('POST'), status: 502 }],
  ])('leaves %s to its caller', (_name, error) => {
    expect(describeApiErrorWith(error, i18n, { title: 'Τίτλος', fallback: 'Κείμενο' })).toEqual({ title: 'Τίτλος', description: 'Κείμενο', fieldErrors: [], status: error.status, serverFault: true })
  })
})

describe('wasRefused', () => {
  it.each([[400, true], [403, true], [404, true], [422, false], [SESSION_REPLACED, false], [429, false], [500, false], [504, false], [undefined, false]])('of %s is %s', (status, refused) => {
    expect(wasRefused({ status })).toBe(refused)
  })
})

describe('openAfter', () => {
  const sends = { before: 'an earlier send', sent: 'this send' }

  it.each([
    ['a 400', { status: 400 }],
    ['a 404', { status: 404 }],
    ['a 409 with a reason', { status: 409, data: { code: 'total_changed' } }],
    ['too many requests', { status: 429 }],
    ['an error that carries its response', { response: { status: 400 } }],
  ])('nothing is after %s: Django looked at it and did nothing', (_what, error) => {
    expect(openAfter(error, sends)).toBeNull()
  })

  it.each([
    ['no answer', new TypeError('Failed to fetch')],
    ['a 500', { status: 500 }],
    ['a 504', { status: 504 }],
    ['an answer of Django we could not read', { status: UNREADABLE_ANSWER }],
    ['the same key still being answered', { status: 409, data: { code: IDEMPOTENCY_IN_FLIGHT } }],
  ])('this send is after %s: it may have been done', (_what, error) => {
    expect(openAfter(error, sends)).toBe('this send')
  })

  it.each([
    ['a 401', { status: 401 }],
    ['a token that was replaced', { status: SESSION_REPLACED }],
  ])('what was before it is after %s, which came before Django looked at the change', (_what, error) => {
    expect(openAfter(error, sends)).toBe('an earlier send')
    expect(openAfter(error, { before: null, sent: 'this send' })).toBeNull()
  })
})

describe('apiFieldErrorsOf', () => {
  // What Django's exception handler answers for a serializer error
  // (`src/core/api/exception_handler.py`): the field keys DRF gave, plus
  // `code` and `fields`. The body is no plain `{ field: string[] }` map.
  const MESSAGE = 'Add the street number after the street name, for example Ermou 12, or enter it in the street number field.'
  const djangoBody = {
    street: [MESSAGE],
    code: 'street_number_missing',
    fields: { street: [{ message: MESSAGE, code: 'street_number_missing' }] },
  }

  it('reads each field error once, from `fields`, with its code', () => {
    expect(apiFieldErrorsOf(djangoBody)).toEqual([
      { name: 'street', message: MESSAGE, code: 'street_number_missing' },
    ])
  })

  it('reads a body from before `fields` by its field keys, skipping the others', () => {
    expect(apiFieldErrorsOf({ phone: ['Enter a valid phone number.'], detail: 'x', code: 'invalid' })).toEqual([
      { name: 'phone', message: 'Enter a valid phone number.' },
    ])
  })

  it('names no field for anything else', () => {
    expect(apiFieldErrorsOf({ detail: 'Not found.', code: 'not_found' })).toEqual([])
    expect(apiFieldErrorsOf({ error: { type: 'invalid_order_data' } })).toEqual([])
    expect(apiFieldErrorsOf(null)).toEqual([])
    expect(apiFieldErrorsOf('phone')).toEqual([])
    expect(apiFieldErrorsOf([])).toEqual([])
  })
})

describe('describeApiErrorWith', () => {
  it('takes the message and code of Django from the body', () => {
    const described = describe_(forwarded(400, { detail: 'Το καλάθι είναι άδειο.', code: 'cart_empty' }), 'Η παραγγελία δεν δημιουργήθηκε')

    expect(described).toMatchObject({
      title: 'Η παραγγελία δεν δημιουργήθηκε',
      description: 'Το καλάθι είναι άδειο.',
      code: 'cart_empty',
      status: 400,
      serverFault: false,
    })
  })

  it('prefers the text mapped to the code over Django\'s message', () => {
    const described = describe_(forwarded(400, { product: 'raw sentence', code: 'must_have_purchased', fields: { product: [{ message: 'raw sentence', code: 'must_have_purchased' }] } }))

    expect(described.description).toBe('Μόνο για προϊόντα που αγόρασες.')
    expect(described.code).toBe('must_have_purchased')
    expect(described.fieldErrors).toEqual([{ name: 'product', message: 'Μόνο για προϊόντα που αγόρασες.', code: 'must_have_purchased' }])
  })

  it('prefers the text mapped to the code over the detail Django sent', () => {
    const described = describe_(forwarded(400, { detail: 'You must have bought it.', code: 'must_have_purchased' }))

    expect(described.description).toBe('Μόνο για προϊόντα που αγόρασες.')
  })

  it('prefers the reason the component knows over the sentence of Django, but not over the mapped code', () => {
    const body = { detail: 'Generic refusal.', code: 'parcel_with_courier' }

    expect(describeApiErrorWith(forwarded(409, body), i18n, { reason: 'Επικοινώνησε μαζί μας.' }).description).toBe('Επικοινώνησε μαζί μας.')
    expect(describeApiErrorWith(forwarded(409, { ...body, code: 'must_have_purchased' }), i18n, { reason: 'Επικοινώνησε μαζί μας.' }).description).toBe('Μόνο για προϊόντα που αγόρασες.')
  })

  it('puts the fallback of the caller before the generic line, and the sentence of Django before the fallback', () => {
    expect(describeApiErrorWith(forwarded(500, undefined), i18n, { fallback: 'Δεν στάλθηκε.' }).description).toBe('Δεν στάλθηκε.')
    expect(describeApiErrorWith(forwarded(400, { detail: 'Άδειο.' }), i18n, { fallback: 'Δεν στάλθηκε.' }).description).toBe('Άδειο.')
  })

  it('uses the first field message as the reason when the body has no detail', () => {
    const described = describe_(forwarded(400, { fields: { email: [{ message: 'Υπάρχει ήδη.', code: 'unique' }] }, code: 'unique' }))

    expect(described.description).toBe('Υπάρχει ήδη.')
  })

  it('names nested fields by their path, a many=True row by its position', () => {
    const described = describe_(forwarded(400, { fields: { items: { 1: { quantity: [{ message: 'Πολύ μικρή.', code: 'min_value' }] } } } }))

    expect(described.fieldErrors).toEqual([{ name: 'items.1.quantity', message: 'Πολύ μικρή.', code: 'min_value' }])
  })

  it('flattens every shape ApiFieldErrors allows: rows by position, a list of rows, nesting inside nesting', () => {
    const message = (text: string) => ({ message: text, code: 'invalid' })
    const described = describe_(forwarded(400, {
      code: 'invalid',
      fields: {
        items: { 0: { quantity: [message('A')] }, 2: { options: { 1: { value: [message('B')] } } } },
        lines: [[message('C')], { sku: [message('D')] }],
        email: [message('E')],
      },
    }))

    expect(described.fieldErrors.map(entry => [entry.name, entry.message])).toEqual([
      ['items.0.quantity', 'A'],
      ['items.2.options.1.value', 'B'],
      ['lines', 'C'],
      ['lines.sku', 'D'],
      ['email', 'E'],
    ])
  })

  it('reads a legacy field map that has no `fields`', () => {
    const described = describe_(forwarded(400, { phone: ['Άκυρο τηλέφωνο.'], nonFieldErrors: ['Δεν γίνεται.'] }))

    expect(described.fieldErrors).toEqual([{ name: 'phone', message: 'Άκυρο τηλέφωνο.' }])
    expect(described.description).toBe('Δεν γίνεται.')
  })

  it('reads allauth\'s errors: the param is the field, the code the code', () => {
    const described = describe_(allAuthThrown(400, { status: 400, errors: [{ code: 'email_taken', message: 'Το email υπάρχει.', param: 'email' }] }))

    expect(described).toMatchObject({ code: 'email_taken', description: 'Το email υπάρχει.' })
    expect(described.fieldErrors).toEqual([{ name: 'email', message: 'Το email υπάρχει.', code: 'email_taken' }])
  })

  it('reads the code a reason or an order error type carries', () => {
    expect(describe_(forwarded(409, { detail: 'x', reason: 'out_of_stock' })).code).toBe('out_of_stock')
    expect(describe_(forwarded(400, { detail: 'x', error: { type: 'min_order_not_met' } })).code).toBe('min_order_not_met')
  })

  it.each([
    ['a 500', forwarded(500, undefined), true],
    ['a 502 that carried nothing', { status: 502, data: { statusCode: 502, statusMessage: 'Bad Gateway' } }, true],
    ['a call that got no answer', new TypeError('Failed to fetch'), true],
  ])('says it is on our side for %s', (_label, error, serverFault) => {
    const described = describe_(error)

    expect(described.serverFault).toBe(serverFault)
    expect(described.description).toBe('Κάτι πήγε στραβά από τη δική μας πλευρά.')
  })

  it('says the request was not accepted for a 4xx that explains nothing', () => {
    expect(describe_(forwarded(400, {})).description).toBe('Το αίτημα δεν έγινε δεκτό.')
  })

  it('says to slow down on a 429 with no message of its own', () => {
    expect(describe_({ status: 429, data: { statusCode: 429, statusMessage: 'Too Many Requests' } }).description).toBe('Πολλές αιτήσεις.')
  })

  it('never shows transport text: error.message and statusText', () => {
    const error = Object.assign(new Error('[POST] "/api/x": 400 Bad Request'), { ...forwarded(400, undefined), statusText: 'Bad Request' })

    expect(describe_(error).description).not.toMatch(/POST|Bad Request/)
  })

  it('carries the request id of the failed response', () => {
    const error = { ...forwarded(400, { detail: 'No.' }), response: { headers: new Headers({ 'x-request-id': 'req-9' }) } }

    expect(describe_(error).requestId).toBe('req-9')
  })

  it('titles with the generic error headline when the action gives none', () => {
    expect(describe_(forwarded(400, { detail: 'No.' })).title).toBe('Σφάλμα')
  })
})

describe('isAborted', () => {
  it('is yes for a call we ended, as ofetch and as the browser reject it, and no for any other', async () => {
    const { createFetch } = await import('ofetch')
    const rejectedWith = (reason: unknown) => createFetch({ fetch: () => Promise.reject(reason) })('/api/x', { retry: 0 }).catch((error: unknown) => error)

    const ended = AbortSignal.abort().reason as unknown
    expect([isAborted(await rejectedWith(ended)), isAborted(ended)]).toEqual([true, true])
    expect([isAborted(await rejectedWith(new TypeError('fetch failed'))), isAborted(forwarded(503, {})), isAborted(null)]).toEqual([false, false, false])
  })
})
