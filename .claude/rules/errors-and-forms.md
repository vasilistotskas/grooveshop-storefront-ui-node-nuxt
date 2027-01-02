---
paths:
  - "app/components/**"
  - "app/composables/**"
  - "app/utils/{apiError,error}.ts"
  - "app/error.vue"
---

# Failed requests and forms

Read this before you handle a failed `$api` call or add a form.

## Say the server's reason

A failed call tells the shopper why, in the page's language, from Django's error body
(`docs/error-contract.md` in the Django repository: `detail` or field keys, a stable `code`, and for
validation `fields: { field: [{ message, code }] }`).

- Never show a sentence the component wrote in advance, `error.message` or `statusText` (English transport
  text), and never compare against translated text.
- A code the storefront should say in its own words gets an `errors.codes.<code>` entry in `el-GR.json` and
  `en-US.json`.

| To do this | Use |
|---|---|
| Turn an error into title and description | `describeApiError(error, { title?, reason?, fallback?, opensPayment? })` (`app/utils/apiError.ts`) |
| Toast it | `useApiError().notify(id, error, { title, fallback })` |
| Report a form's failure | `useApiFormErrors(form, { fields }).reportFailure(id, error, { title })` |
| Keep a blocking failure on the page | `useCheckoutSubmit().submitError`, shown by `<CheckoutSubmitError>` over `<ApiErrorAlert>` |

### `describeApiError`

It returns `title`, `description`, `code`, `fieldErrors`, `requestId`, `status`, `serverFault` and
`unanswered`. Django's body is `error.data` from every route (`handleError` forwards it). Only allauth's flows
wrap theirs, at `error.data.data`.

The text is the first of these that exists:

1. `errors.codes.<code>` in the locale files;
2. `reason`, a typed refusal the component can explain better;
3. Django's message;
4. `fallback`;
5. a generic line: "something went wrong on our side" for a 5xx or no answer, else "not accepted".

**A write that ended in 504 may have been done.** We stopped waiting, so it is told as "still checking",
over any headline or fallback (`unanswered`).

- `opensPayment` is for a call that only opens a payment page.
- A question sent as a POST (a quote, a gift card check, a withdrawal lookup) says that nothing was ordered
  or changed. Add a new one to `READS_BY_POST` in `apiError.ts`.
- A page that could not read an order draws `CheckoutStillChecking`, unless `wasRefused(error)`: only
  Django's own refusal says an order or payment does not exist.

### Is the change still open?

The order and a withdrawal keep a key or a hold until answered. One rule says whether it is still open:
`openAfter(error, { before, sent })`.

| After this send | It is |
|---|---|
| No answer, a 5xx, `UNREADABLE_ANSWER` (our server's 422: the order may exist, `orderMaybePlaced`) or `idempotency_in_flight` | open |
| A 401 or 425 | as it was before: Django refused the token before it looked at the key |
| Any other 4xx | not open |

### Where the failure is shown

- The id of a toast is the **action's** (`review:create`), so a repeated failure pulses one toast.
- The toast's details hold the code and request id. One raised during server render has them in its text and
  no button, because a function in a toast travels in the payload and answers the page with 500. Never add
  a toast with `actions[].onClick` in code a server render reaches.
- In a form, errors on rendered fields go under their inputs (`UForm.setErrors`), anything else is a toast.
  `useSavedAddressErrors` handles checkout's hidden fields on top.
- A failure that blocks a step stays on the page, because a toast times out. So does a list a form cannot do
  without: `RegionPicker` takes `retry` (`retryRegions` of `useCountryRegions` and `useCheckoutForm`), set only
  while regions could not be read, and offers to ask again beside the field.
- `test/unit/source-rules/errors-go-through-the-helper.spec.ts` fails a hand-written error toast in a
  `catch`.

## When a form tells what is wrong

A form shows errors **at the press of its button**, and from then on as it is typed, never when a field is
left. A press leaves the field, so a line that came or went then would move the button from under the
finger, and no press would be sent.

- `app/components/UForm.vue` and `UAuthForm.vue` replace Nuxt UI's forms by name, so every `<UForm>` follows
  this (`useToldAtThePress`). Props, events and slots are the library's. Set no `validate-on`.
- What a field shows once left waits until the press is released (`useAfterPress`). So do a field that
  changes height on leaving and `FormStreetInput`'s question.
- A new form gets a line in `PLACES` of `test/browser/formPress.spec.ts`. One whose field corrects something
  on leaving goes in `PUT_RIGHT`.

## Typed text survives hydration

Every form the server draws keeps what was typed or filled before it hydrated
(`useKeepTypedBeforeHydration`).

- A new form with text fields calls it before its first `await`, and a `UAuthForm` calls
  `useKeepTypedInAuthForm`. Else `test/unit/source-rules/typed-text-survives-hydration.spec.ts` needs a
  reason.
- It keeps named text, pin and number fields only. A control it cannot keep, such as a date field, is
  `readonly` until `onHydrated`.
