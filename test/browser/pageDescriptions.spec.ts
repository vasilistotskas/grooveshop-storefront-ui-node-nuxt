import type { IncomingMessage, ServerResponse } from 'node:http'
import { Window } from 'happy-dom'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeContentPage } from '../fixtures/contentPage'
import { storeWithFeatures } from '../fixtures/tenantConfig'
import { sendJson } from '../helpers/e2e'
import { realBlocks } from '../helpers/realBlocks'
import { DESIGNS, SCHEMA, browserStoreUpstream, designOf, faults } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * What a search engine gets of the pages that hold no record, from the server
 * of the production build: each has one h1 and a description of its own. They
 * all sent the store's general one, which Google asks for on the home page
 * alone (Search Central, "Control your snippets"), and the page of a
 * newsletter form had no h1 (storefront#907).
 */
const GENERAL = 'Η γενική περιγραφή του καταστήματος.'
const TITLE = 'Newsletter: οδηγοί και απάτες'
const WRITTEN = 'Πώς επιστρέφεις μια παραγγελία, όπως το έγραψε το κατάστημα.'

const section = (type: string, settings: Record<string, unknown> = {}) => ({ type: `${type}@${realBlocks.find(block => block.type === type)!.version}`, settings })
const text = (words: string) => section('rich_text', { content: `<p>${words}</p>` })
/** webside's about and vision pages are sections of its own design with fixed copy; another store writes its own. */
const PAGES = (design: Design): Record<string, { settings?: Record<string, string>, section: ReturnType<typeof section> }> => ({
  'home': { section: text('Κείμενο της αρχικής.') },
  'about': { section: design === 'webside' ? section('about_content') : text('Ποιοι είμαστε.') },
  'vision': { section: design === 'webside' ? section('vision_content') : text('Τι θέλουμε να πετύχουμε.') },
  'weekly-mail': { settings: { seoTitle: TITLE }, section: section('newsletter_signup', { heading: 'Στο email σου', description: 'Οι νέοι οδηγοί, μία φορά την εβδομάδα.' }) },
  'described': { settings: { seoDescription: WRITTEN }, section: text('Το κείμενο της σελίδας.') },
})
const DOCUMENTS = ['terms', 'privacy', 'cookies', 'return-policy'].map((slug, index) => makeContentPage({
  id: index + 1,
  slug,
  translations: { el: { title: `Κείμενο ${slug}`, body: '<h2>Άρθρο 1</h2><p>Κείμενο.</p>', ...(slug === 'return-policy' && { seoDescription: WRITTEN }) } },
}))

function upstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  const host = url.searchParams.get('domain') ?? String(req.headers['x-forwarded-host'])
  const design = designOf(host)
  if (design && path === '/tenant/resolve') {
    return sendJson(res, { ...storeWithFeatures([], host), schemaName: SCHEMA[design], storeName: 'Κατάστημα', storeDescription: GENERAL })
  }
  const key = path.match(/^\/builder\/published\/(.+)$/)?.[1]
  const page = design && key ? PAGES(design)[key] : undefined
  if (page) {
    return sendJson(res, { release: 1, locale: 'el', embeddedVideos: [], theme: null, groups: {}, page: { key: `page:${key}`, version: 1, settings: page.settings ?? {}, sections: { own: page.section }, order: ['own'] } })
  }
  const document = DOCUMENTS.find(({ slug }) => path === `/content-page/${slug}`)
  if (document) return sendJson(res, document)
  browserStoreUpstream(req, res, url)
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(() => storefront?.stop())

/** What the server sent for the page at `path`: its h1s, and its descriptions for a search result and for a shared link. */
async function sent(design: Design, path: string) {
  const { statusCode, body } = await storefront.request(design, path)
  expect(statusCode, path).toBe(200)
  const { document } = new Window({ settings: { disableJavaScriptEvaluation: true, disableCSSFileLoading: true } })
  document.write(body)
  const contents = (selector: string) => [...document.querySelectorAll(selector)].map(tag => tag.getAttribute('content'))
  return {
    h1: [...document.querySelectorAll('h1')].map(heading => heading.textContent.trim()),
    description: contents('meta[name="description"]'),
    shared: contents('meta[property="og:description"]'),
  }
}
const page = (h1: string, description: string) => ({ h1: [h1], description: [description], shared: [description] })

const CONTACT = 'Στείλτε το μήνυμά σας στο κατάστημα Κατάστημα από τη φόρμα επικοινωνίας και θα σας απαντήσουμε με email.'
const each = {
  webside: {
    '/about': page('Τι Είναι Το Κατάστημα', 'To Κατάστημα, είναι μία ηλεκτρονική πλατφόρμα Microlearning και ηλεκτρονικού εμπορίου, όπου μπορείς να εκπαιδευτείς και να λάβεις χρήσιμες πληροφορίες…'),
    '/vision': page('Όραμα', 'Στο Κατάστημα, οραματιζόμαστε έναν κόσμο όπου όλοι θα αξιοποιούν τη δύναμη της τεχνολογίας με αυτοπεποίθηση και ασφάλεια. Αποστολή μας είναι να…'),
    '/contact': page('Επικοινωνήστε μαζί μας', CONTACT),
  },
  others: {
    '/about': page('Σχετικά με εμάς', 'Ποιοι είμαστε.'),
    '/vision': page('Όραμα', 'Τι θέλουμε να πετύχουμε.'),
    '/contact': page('Μίλα με έναν άνθρωπο', CONTACT),
  },
}

describe.each(DESIGNS)('in the design %s', (design) => {
  it('every page has one h1 and a description of its own, the store\'s general one only the home page', async () => {
    const pages = {
      '/': page('Κατάστημα', GENERAL),
      ...each[design === 'webside' ? 'webside' : 'others'],
      '/weekly-mail': page(TITLE, 'Οι νέοι οδηγοί, μία φορά την εβδομάδα.'),
      '/described': page('Κατάστημα', WRITTEN),
      '/terms-of-use': page('Κείμενο terms', `Οι όροι και προϋποθέσεις που διέπουν τη χρήση της ιστοσελίδας ${design}.localhost.`),
      '/privacy-policy': page('Κείμενο privacy', 'Πώς συλλέγουμε, χρησιμοποιούμε και προστατεύουμε τα προσωπικά σας δεδομένα.'),
      '/cookies-policy': page('Κείμενο cookies', 'Πώς χρησιμοποιούμε τα cookies στην ιστοσελίδα μας και πώς μπορείς να τα ελέγξεις.'),
      '/return-policy': page('Κείμενο return-policy', WRITTEN),
    }
    const answers = await Promise.all(Object.keys(pages).map(async path => [path, await sent(design, path)]))

    expect(Object.fromEntries(answers)).toEqual(pages)
    expect([...faults]).toEqual([])
  })
})
