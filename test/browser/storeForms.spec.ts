import type { IncomingMessage } from 'node:http'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Page } from 'playwright-core'
import type { ElementItem } from '../../app/utils/uiElement'
import type { BuilderNode, BuilderPageResponse } from '../../shared/types/builder'
import { staticChildId } from '../../shared/builder/staticParts'
import quote from '../../app/builder/forms/quote.json'
import visit from '../../app/builder/forms/visit.json'
import { sendJson } from '../helpers/e2e'
import { atRest } from './atRest'
import { findings, misfits, pageOpener } from './elementPages'
import { press } from './press'
import { browserStoreUpstream, DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A form a store made, as a visitor of every design meets it, fills it in and
 * sends it to a Django that answers as `docs/builder/forms.md` there says.
 */
const WIDTHS = [320, 390, 768, 1280]
const LONG = 'Ηλεκτροεγκεφαλογραφήματα και δωρεάν αποστολή σε όλη την Ελλάδα '.repeat(3).trim()

const node = (type: string, settings: Record<string, unknown> = {}, blocks: Record<string, BuilderNode> = {}): BuilderNode =>
  ({ type: `${type}@1`, settings, ...(Object.keys(blocks).length > 0 && { blocks, blockOrder: Object.keys(blocks) }) })
/** A page of one form, `form`, whose fields are known by their ids. */
const page = (fields: Record<string, BuilderNode>, settings: Record<string, unknown> = {}, surface?: string) => ({ section: node('free_section', { ...(surface && { surface }) }, {
  form: node('form', { name: 'Μόνο για εμάς', purpose: 'Για να σας απαντήσουμε.', ...settings }, { ...fields, [staticChildId('form', 'submitButton')]: node('button', { label: 'Στείλτε το' }) }),
}) })
const ready = (form: unknown) => ({ section: node('free_section', {}, { form: form as BuilderNode }) })

const options = (type: string, ...labels: string[]) => Object.fromEntries(labels.map((label, at) => [`${type}_${at}`, node(type, { label, ...(type !== 'select_item' && { description: 'Μία γραμμή για αυτό' }) })]))
/** Every field there is, with the words a store may give each. */
const every = (words: (label: string) => string, more: Record<string, unknown> = {}) => ({
  name: node('input', { label: words('Ονοματεπώνυμο'), description: words('Όπως γράφεται'), required: true, autocomplete: 'name', width: 'half', ...more }),
  email: node('input', { label: words('Email'), type: 'email', width: 'half', placeholder: 'maria@example.com', ...more }),
  message: node('textarea', { label: words('Μήνυμα'), ...more }),
  intro: node('text', { content: `<p>${words('Λίγα ακόμα')}</p>` }),
  topic: node('radio_group', { label: words('Τι αφορά;'), description: words('Διαλέξτε ένα'), required: true, ...more }, options('radio_group_item', words('Στέγη'), words('Επισκευή'))),
  extras: node('checkbox_group', { label: words('Τι άλλο;'), ...more }, options('checkbox_group_item', words('Μέτρηση'), words('Μελέτη'))),
  hour: node('select', { label: words('Τι ώρα;'), width: 'half', ...more }, options('select_item', 'Πρωί', 'Απόγευμα')),
  day: node('input_date', { label: words('Ημέρα'), fromToday: true, width: 'half', ...more }),
  time: node('input_time', { label: words('Ώρα'), width: 'half', ...more }),
  people: node('input_number', { label: words('Άτομα'), min: 1, max: 10, width: 'half', ...more }),
  stars: node('input_rating', { label: words('Πώς σας φάνηκε;'), length: 10, ...more }),
  news: node('checkbox', { label: words('Να με καλέσετε'), description: words('Μία φορά'), ...more }),
})
const same = (label: string) => label
const longer = (label: string) => `${label} ${LONG}`
const unbroken = (label: string) => `${label}${LONG.replaceAll(' ', '')}`
const small = { name: node('input', { label: 'Ονοματεπώνυμο', required: true }), message: node('textarea', { label: 'Μήνυμα' }) }

const PAGES: Record<string, () => Record<string, BuilderNode>> = {
  every: () => page(every(same)),
  long: () => page(every(longer), { purpose: LONG }),
  unbroken: () => page(every(unbroken), { purpose: LONG.replaceAll(' ', '') }),
  ink: () => page(every(same), {}, 'ink'),
  muted: () => page(every(same), {}, 'muted'),
  quote: () => ready(quote.node),
  visit: () => ready(visit.node),
  small: () => page(small),
  number: () => page({ name: small.name, people: node('input_number', { label: 'Άτομα', min: 1, max: 10 }) }),
  window: () => ({ section: node('free_section', {}, { modal: node('modal', { title: 'Ζητήστε προσφορά' }, {
    ...page(small).section.blocks,
    'modal-trigger': node('button', { label: 'Άνοιγμα' }),
    'modal-footer': node('element_slot'),
  }) }) }),
  /** The same window, opened from a section that holds no form. */
  elsewhere: () => ({ opener: node('free_section', {}, { go: node('button', { label: 'Από αλλού', action: { kind: 'openWindow', window: 'modal' } }) }), ...PAGES.window!() }),
}

/** What Django has got, by the name the visitor wrote, and what it says to each of these. */
const got: Record<string, unknown>[] = []
const DETAIL = 'Τα λόγια του Django.'
const REFUSALS: Record<string, [status: number, body: Record<string, unknown>]> = {
  field: [400, { values: { message: [DETAIL] }, code: 'invalid', fields: { values: { message: [{ message: DETAIL, code: 'invalid' }] } } }],
  gone: [404, { detail: DETAIL, code: 'form_not_found' }],
  closed: [409, { detail: DETAIL, code: 'form_closed' }],
  large: [413, { detail: DETAIL, code: 'answer_too_large' }],
  often: [429, { detail: DETAIL, code: 'throttled' }],
  full: [503, { detail: DETAIL, code: 'form_answers_full' }],
}
/** Where the visitor is taken, but to what is said above the button. */
const FOCUS: Record<string, string> = { field: 'message', full: `Η φόρμα δεν στάλθηκε${DETAIL}Επικοινώνησε με το κατάστημα` }

const bodyOf = async (req: IncomingMessage) => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString('utf-8')) as { answerId: string, version: number, values: Record<string, string> }
}

/** What the answer to the form of a name waits for. */
const held = new Map<string, Promise<void>>()

let storefront: Storefront
const onPage = pageOpener(() => storefront)
beforeAll(async () => {
  storefront = await startStorefront({ upstream: (req, res, url) => {
    const name = url.pathname.match(/\/builder\/(?:published|preview\/shared-preview-token-0000)\/([\w-]+)$/)?.[1] ?? ''
    if (Object.hasOwn(PAGES, name)) {
      const sections = PAGES[name]!()
      sendJson(res, { release: 1, locale: 'el', embeddedVideos: [], theme: null, groups: {}, page: { key: `page:${name}`, version: 7, settings: {}, sections, order: Object.keys(sections) } })
      return
    }
    if (url.pathname !== '/api/v1/forms/answers') return browserStoreUpstream(req, res, url)
    void bodyOf(req).then((answer) => {
      got.push(answer)
      const refusal = REFUSALS[answer.values.name!]
      if (refusal) sendJson(res, refusal[1], refusal[0])
      else if (answer.values.name === 'changed' && answer.version === 7) sendJson(res, { detail: DETAIL, code: 'form_changed' }, 409)
      else void Promise.resolve(held.get(answer.values.name!)).then(() => sendJson(res, { answerId: answer.answerId }, 201))
    })
  } })
})
afterAll(async () => {
  await storefront?.stop()
})

const from = (name: string) => got.filter(answer => (answer.values as Record<string, string>).name === name)
const form = (page: Page) => page.locator('#main-content form')
const send = (page: Page) => form(page).getByRole('button', { name: 'Στείλτε το' })
/** Until the section is live: its button is off before. */
const live = (page: Page) => form(page).locator('button[type="submit"]:enabled').waitFor()
const until = (check: () => Promise<void> | void) => vi.waitFor(check, { timeout: 10000, interval: 100 })
const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.getAttribute('name') || document.activeElement?.tagName)

describe.concurrent.each(DESIGNS)('a form of the store in the design %s', (design) => {
  it.each(['every', 'long', 'unbroken'].flatMap(name => WIDTHS.map(width => [name, width] as const)))('fits its place with every word in sight, %s at %i px', async (name, width) => {
    expect(await onPage(design, name, { width }, misfits)).toEqual({ width, past: [], cut: [] })
  })

  it.each(['every', 'ink', 'muted', 'quote', 'visit'].flatMap(name => (['light', 'dark'] as const).map(scheme => [name, scheme] as const)))('has nothing an accessibility check finds, untouched and refused, %s in the %s', async (name, colorScheme) => {
    expect(await onPage(design, name, { colorScheme }, async (page) => {
      const before = await findings(page)
      await form(page).locator('button[type="submit"]').click()
      await page.locator('[data-slot="error"]').first().waitFor()
      return [...before, ...await findings(page)]
    })).toEqual([])
  })

  it('stands its fields side by side as tall and as round as each other', async () => {
    const boxes = await onPage(design, 'every', { width: 1280 }, page => form(page).locator('input[name="email"], [role="combobox"], input[name="day"], input[name="time"], [role="spinbutton"]')
      .evaluateAll(fields => fields.map((field) => {
        const { borderRadius } = getComputedStyle(field)
        return `${Math.round(field.getBoundingClientRect().height)} ${borderRadius}`
      })))
    expect(boxes).toHaveLength(5)
    expect([...new Set(boxes)]).toHaveLength(1)
  })

  it.each(['every', 'visit'])('stands the boxes of two fields beside each other level, whatever is said above each: %s', async (name) => {
    const tops = await onPage(design, name, { width: 1280 }, page => form(page).locator('input:not([name="fax_extension"]), [role="combobox"]').evaluateAll((fields) => {
      const boxes = fields.map(field => field.getBoundingClientRect()).filter(({ width }) => width > 20)
      return boxes.slice(1).flatMap((box, at) => boxes[at]!.right <= box.left ? [Math.round(box.top - boxes[at]!.top)] : [])
    }))
    expect(tops).toEqual(name === 'every' ? [0, 0, 0] : [0, 0])
  })

  it('does not thank for a date that was only begun, and says so at it', async () => {
    const name = `half-${design}`
    const read = await onPage(design, 'every', { width: 1280 }, async (page) => {
      await live(page)
      await form(page).getByLabel('Ονοματεπώνυμο').fill(name)
      await form(page).getByRole('radio', { name: /Στέγη/ }).click()
      await form(page).getByLabel('Ημέρα').focus()
      await page.keyboard.type('04')
      await form(page).locator('input[name="time"]').focus()
      await page.keyboard.type('10')
      await send(page).click()
      await form(page).locator('input[name="day"]:focus').waitFor()
      return page.locator('[data-slot="error"]').allInnerTexts()
    })
    expect(read).toEqual(['Η ημερομηνία δεν είναι ολόκληρη ή δεν υπάρχει.', 'Η ώρα δεν είναι ολόκληρη.'])
    expect(from(name)).toEqual([])
  })

  it('takes the first press on its button, on its upper edge too, from a field that is wrong', async () => {
    const read = await onPage(design, 'every', { width: 1280 }, async (page) => {
      await live(page)
      await form(page).getByLabel('Ονοματεπώνυμο').fill('press')
      await form(page).getByRole('radio', { name: /Στέγη/ }).click()
      await form(page).getByLabel('Email').fill('maria')
      await press(page, send(page))
      await form(page).locator('input[name="email"]:focus').waitFor()
      return page.locator('[data-slot="error"]').allInnerTexts()
    })
    expect(read).toEqual(['Γράψε ένα έγκυρο email.'])
  })

  it('takes the press on its button, on its lower edge too, from a number that is put right', async () => {
    const name = `number-${design}`
    await onPage(design, 'number', { width: 1280 }, async (page) => {
      await live(page)
      const people = form(page).getByRole('spinbutton')
      await form(page).getByLabel('Ονοματεπώνυμο').fill(name)
      await people.fill('20')
      await send(page).click()
      await page.locator('[data-slot="error"]').waitFor()
      await people.fill('5')
      await press(page, send(page), 'lower')
      await until(() => expect(from(name)).toHaveLength(1))
    })
  })

  it('is live only when each of its fields is, so what is typed in one whose script comes late is sent', async () => {
    const name = `late-${design}`
    await onPage(design, 'number', { width: 1280 }, async (page) => {
      let release!: () => void
      const late = new Promise<void>(resolve => release = resolve)
      const scripts = { onTheWay: 0, held: 0 }
      await page.route('**/_nuxt/*.js', async (route) => {
        scripts.onTheWay++
        const response = await route.fetch()
        const body = await response.text()
        // The script that draws a number field, in whichever file the build put it.
        if (body.includes('inputNumber.decrement')) {
          scripts.held++
          await late
        }
        await route.fulfill({ response, body })
        scripts.onTheWay--
      })
      await page.reload({ waitUntil: 'commit' })
      // Every other script is there and has done what it does.
      await until(async () => {
        await atRest(page)
        expect(scripts.held).toBeGreaterThan(0)
        expect(scripts.onTheWay).toBe(scripts.held)
      })
      expect(await send(page).isDisabled()).toBe(true)
      release()
      await live(page)
      await form(page).getByLabel('Ονοματεπώνυμο').fill(name)
      await form(page).getByRole('spinbutton').fill('5')
      await send(page).click()
      await until(() => expect(from(name).map(({ values }) => Object.values(values as object))).toEqual([[name, 5]]))
    })
  })

  it('is filled in with the keyboard alone and sent once, and says so where the reader is', async () => {
    const name = `keyboard-${design}`
    const read = await onPage(design, 'every', { width: 1280 }, async (page) => {
      await live(page)
      await form(page).getByLabel('Ονοματεπώνυμο').focus()
      await page.keyboard.type(name)
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await page.keyboard.type('Γραμμή ένα')
      await page.keyboard.press('Enter')
      await page.keyboard.type('Γραμμή δύο')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Space')
      await form(page).getByLabel('Άτομα').fill('12')
      await form(page).getByLabel('Άτομα').press('Tab')
      await send(page).click()
      await page.getByText('Γράψε έναν αριθμό έως 10.').waitFor()
      const inWay = await page.evaluate(() => (document.activeElement as HTMLInputElement).value)
      await form(page).getByLabel('Άτομα').fill('4')
      await send(page).focus()
      let release!: () => void
      held.set(name, new Promise(resolve => release = resolve))
      await page.keyboard.press('Enter')
      await until(() => expect(from(name)).toHaveLength(1))
      // Pressed again while it is on its way.
      await page.keyboard.press('Enter')
      await atRest(page)
      release()
      await page.getByRole('status').filter({ hasText: 'Σε ευχαριστούμε.' }).waitFor()
      return { inWay, focus: await focused(page) }
    })
    expect(read).toEqual({ inWay: '12', focus: 'Σε ευχαριστούμε. Λάβαμε όσα μας έστειλες.' })
    expect(from(name)).toEqual([{
      answerId: expect.stringMatching(/^[\da-f-]{36}$/), document: 'page:every', version: 7, form: 'form', locale: 'el', path: '/every', trap: '',
      values: { name, message: 'Γραμμή ένα\nΓραμμή δύο', topic: 'radio_group_item_0', people: 4, news: false },
    }])
  })

  it('takes each kind of answer by its own control', async () => {
    const name = `each-${design}`
    await onPage(design, 'every', {}, async (page) => {
      const field = (label: string) => form(page).getByLabel(label)
      await live(page)
      await field('Ονοματεπώνυμο').fill(name)
      await form(page).getByRole('radio', { name: /Επισκευή/ }).click()
      await form(page).getByRole('checkbox', { name: /Μέτρηση/ }).click()
      await form(page).getByRole('checkbox', { name: /Μελέτη/ }).click()
      await form(page).getByRole('combobox', { name: /Τι ώρα/ }).click()
      await page.getByRole('option', { name: 'Απόγευμα' }).click()
      await field('Ημέρα').fill('2030-03-04')
      await form(page).locator('input[name="time"]').fill('10:30')
      await form(page).getByRole('radiogroup', { name: /Πώς σας φάνηκε/ }).locator('[data-slot="item"]').nth(7).click()
      await form(page).getByRole('checkbox', { name: /Να με καλέσετε/ }).click()
      await send(page).click()
      await page.getByRole('status').filter({ hasText: 'Σε ευχαριστούμε.' }).waitFor()
    })
    expect(from(name).map(({ values }) => values)).toEqual([{ name, topic: 'radio_group_item_1', extras: ['checkbox_group_item_0', 'checkbox_group_item_1'], hour: 'select_item_1', day: '2030-03-04', time: '10:30', stars: 8, news: true }])
  })

  it.each(Object.keys(REFUSALS))('keeps what was typed and says why Django does not take it: %s', async (name) => {
    const read = await onPage(design, 'small', {}, async (page) => {
      await live(page)
      await form(page).getByLabel('Ονοματεπώνυμο').fill(name)
      await form(page).getByLabel('Μήνυμα').fill('Πολλά λόγια')
      await send(page).click()
      await page.getByText(DETAIL).waitFor()
      return { focus: (await focused(page))?.replaceAll(/\s+/g, ' '), typed: await form(page).getByLabel('Μήνυμα').inputValue(), contact: await form(page).getByRole('link', { name: 'Επικοινώνησε με το κατάστημα' }).count() }
    })
    expect(read).toEqual({ focus: FOCUS[name] ?? `Η φόρμα δεν στάλθηκε${DETAIL}`, typed: 'Πολλά λόγια', contact: name === 'full' ? 1 : 0 })
  })

  it('is what it was before the page is live: it sends nothing to the page, and what was typed then is sent later', async () => {
    const name = `early-${design}`
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 390, height: 900 } })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    let release!: () => void
    const held = new Promise<void>(resolve => release = resolve)
    await page.route('**/_nuxt/**/*.js', async (route) => {
      await held
      await route.continue()
    })
    const asked: string[] = []
    page.on('request', request => request.method() === 'POST' && !/\/api\/(?!forms)/.test(request.url()) && asked.push(new URL(request.url()).pathname))
    await page.goto(storefront.url(design, '/small'), { waitUntil: 'commit' })
    await form(page).getByLabel('Ονοματεπώνυμο').fill(name)
    expect(await send(page).isDisabled()).toBe(true)
    await send(page).click({ force: true })
    await form(page).getByLabel('Ονοματεπώνυμο').press('Enter')
    expect([asked, new URL(page.url()).pathname]).toEqual([[], '/small'])
    // No script has come: the stylesheet alone says so, after a while, and nothing above it moves.
    const late = form(page).locator('[data-form-late]')
    const place = () => send(page).evaluate(button => [button.getBoundingClientRect().top + scrollY, button.closest('form')!.getBoundingClientRect().bottom - button.getBoundingClientRect().bottom].map(Math.round))
    expect([await late.isVisible(), (await place())[1]]).toEqual([false, 0])
    const [top] = await place()
    await late.waitFor()
    expect([(await place())[0], (await place())[1]! > 20]).toEqual([top, true])
    expect(await late.getByRole('link', { name: 'Επικοινώνησε με το κατάστημα' }).getAttribute('href')).toBe('/contact')
    release()
    await live(page)
    expect(await late.count()).toBe(0)
    expect(await form(page).getByLabel('Ονοματεπώνυμο').inputValue()).toBe(name)
    await send(page).click()
    await page.getByRole('status').filter({ hasText: 'Σε ευχαριστούμε.' }).waitFor()
    expect(from(name)).toHaveLength(1)
    await visitor.close()
  })

  it('in a window keeps what was typed when it closes, and is sent from it', async () => {
    const name = `window-${design}`
    const read = await onPage(design, 'window', {}, async (page) => {
      const opened = page.getByRole('dialog', { name: 'Ζητήστε προσφορά' })
      await until(async () => {
        await page.getByRole('button', { name: 'Άνοιγμα', exact: true }).click()
        await opened.waitFor({ timeout: 1000 })
      })
      await opened.getByLabel('Ονοματεπώνυμο').fill(name)
      await page.keyboard.press('Escape')
      await opened.waitFor({ state: 'detached' })
      await page.getByRole('button', { name: 'Άνοιγμα', exact: true }).click()
      await opened.getByRole('button', { name: 'Στείλτε το' }).click()
      await opened.getByRole('status').filter({ hasText: 'Σε ευχαριστούμε.' }).waitFor()
      return focused(page)
    })
    expect(read).toBe('Σε ευχαριστούμε. Λάβαμε όσα μας έστειλες.')
    expect(from(name)).toEqual([expect.objectContaining({ document: 'page:window', version: 7, form: 'form', values: { name } })])
  })

  it('in a window is sent from a button of another section too', async () => {
    const name = `elsewhere-${design}`
    await onPage(design, 'elsewhere', {}, async (page) => {
      const opened = page.getByRole('dialog', { name: 'Ζητήστε προσφορά' })
      await until(async () => {
        await page.getByRole('button', { name: 'Από αλλού', exact: true }).click()
        await opened.waitFor({ timeout: 1000 })
      })
      await opened.getByLabel('Ονοματεπώνυμο').fill(name)
      await opened.getByRole('button', { name: 'Στείλτε το' }).click()
      await opened.getByRole('status').filter({ hasText: 'Σε ευχαριστούμε.' }).waitFor()
    })
    expect(from(name)).toEqual([expect.objectContaining({ document: 'page:elsewhere', version: 7, form: 'form', values: { name } })])
  })

  it('sends nothing from a share link, filled in and pressed, and says so', async () => {
    const name = `shared-${design}`
    const asked: string[] = []
    const said = await onPage(design, '_builder/preview/shared-preview-token-0000/small', {}, async (page) => {
      page.on('request', request => request.url().includes('/api/forms') && asked.push(request.url()))
      await live(page)
      await form(page).getByLabel('Ονοματεπώνυμο').fill(name)
      await send(page).click()
      await form(page).getByRole('alert').waitFor()
      return form(page).getByRole('alert').innerText()
    })
    expect(said).toBe('Αυτή είναι προεπισκόπηση. Η φόρμα στέλνει μόνο από τη δημοσιευμένη σελίδα.')
    expect([asked, from(name)]).toEqual([[], []])
  })

  it('asks the server nothing of the form until it is sent', async () => {
    const { body } = await storefront.request(design, '/small')
    // All of the notice is in the page as it is sent.
    const said = await onPage(design, 'small', {}, page => page.evaluate(html => new DOMParser().parseFromString(html, 'text/html').querySelector('#main-content form')!.textContent, body))
    expect(said.replaceAll(/\s+/g, ' ')).toContain('Για να σας απαντήσουμε. Κρατάμε τις απαντήσεις για 365 ημέρες. Πολιτική απορρήτου')
    expect(body).not.toContain('Μόνο για εμάς</')
    const asked = await onPage(design, 'small', {}, async page => page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name).filter(name => name.includes('/api/forms'))))
    expect(asked).toEqual([])
  })
})

it('a form that was published again while it was open is read again in place, under what was typed, and sent as it is now', async () => {
  const read = await onPage(DESIGNS[0]!, 'small', {}, async (page) => {
    // As the server answers once Django has told it to forget the page.
    await page.route('**/api/builder/pages/small*', async (route) => {
      const answer = await route.fetch()
      const read = await answer.json() as BuilderPageResponse
      const [section] = read.page!.sections
      section!.formSource!.version = 8
      ;((section!.props.elements as ElementItem[])[0]!.part.elements!).push({ type: 'input', part: { nodeId: 'phone', label: 'Τηλέφωνο', type: 'tel' } })
      await route.fulfill({ json: read })
    })
    await live(page)
    await form(page).getByLabel('Ονοματεπώνυμο').fill('changed')
    await form(page).getByLabel('Μήνυμα').fill('Πολλά λόγια')
    await send(page).click()
    await page.getByText('Η φόρμα άλλαξε όσο τη συμπλήρωνες').waitFor()
    await form(page).getByLabel('Τηλέφωνο').fill('2310 924440')
    await send(page).click()
    await page.getByRole('status').filter({ hasText: 'Σε ευχαριστούμε.' }).waitFor()
  })
  expect(read).toBeUndefined()
  expect(from('changed').map(({ version, values }) => [version, values])).toEqual([
    [7, { name: 'changed', message: 'Πολλά λόγια' }],
    [8, { name: 'changed', message: 'Πολλά λόγια', phone: '2310 924440' }],
  ])
})
