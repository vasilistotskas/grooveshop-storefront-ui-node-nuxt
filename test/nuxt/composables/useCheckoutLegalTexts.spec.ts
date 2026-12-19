import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError, getQuery } from 'h3'
import { makeContentPage } from '~~/test/fixtures/contentPage'

/**
 * The version of each checkout legal text an order names
 * (`legalDocuments`, django #1140): the terms of use and the privacy
 * policy, their versions read in the browser under the checkout's own
 * `checkout-legal-versions-<slug>` key.
 *
 * The route is the real `/api/content-pages/<slug>` contract
 * (`registerEndpoint`): `held` is what a cached read answers, `inForce`
 * what a read past the cache (`?fresh=1`) answers, which is Django's text
 * in force.
 */
const OLD = 'a'.repeat(64)
const NEW = 'c'.repeat(64)
const PRIVACY = 'b'.repeat(64)
const PRIVACY_EN = 'd'.repeat(64)

type Answer = ContentPageResponse | Promise<ContentPageResponse> | 'fails'

const legalPage = (slug: CheckoutLegalDocumentEnum, contentHashes: Record<string, string>): ContentPageResponse => ({
  page: makeContentPage({ id: slug === 'terms' ? 1 : 2, slug, contentHashes }),
})

const held: Record<CheckoutLegalDocumentEnum, Answer> = { terms: 'fails', privacy: 'fails' }
const inForce: Record<CheckoutLegalDocumentEnum, Answer> = { terms: 'fails', privacy: 'fails' }
const freshReads: CheckoutLegalDocumentEnum[] = []

for (const slug of ['terms', 'privacy'] as const) {
  registerEndpoint(`/api/content-pages/${slug}`, (event) => {
    const fresh = getQuery(event).fresh === '1'
    if (fresh) freshReads.push(slug)
    const answer = fresh ? inForce[slug] : held[slug]
    if (answer === 'fails') throw createError({ status: 503 })
    return answer
  })
}

const KEY = (slug: CheckoutLegalDocumentEnum) => `checkout-legal-versions-${slug}`

/** The composable in a component, its first reads still in flight. */
async function mountLegalTexts() {
  let texts!: ReturnType<typeof useCheckoutLegalTexts>
  await mountSuspended(defineComponent({
    setup() {
      texts = useCheckoutLegalTexts()
      return () => null
    },
  }), { route: false })
  return texts
}

/** Waits until each text's first read settled. */
async function settled(...slugs: CheckoutLegalDocumentEnum[]) {
  await vi.waitFor(() => {
    for (const slug of slugs) {
      expect(['success', 'error']).toContain(useNuxtApp()._asyncData[KEY(slug)]?.status.value)
    }
  })
}

/** The composable in a component, once each text's first read settled. */
async function legalTexts() {
  const texts = await mountLegalTexts()
  await settled('terms', 'privacy')
  return texts
}

beforeEach(() => {
  clearNuxtData(key => key.startsWith('checkout-legal-versions-'))
  held.terms = legalPage('terms', { el: OLD, en: OLD })
  held.privacy = legalPage('privacy', { el: PRIVACY, en: PRIVACY_EN })
  inForce.terms = legalPage('terms', { el: OLD, en: OLD })
  inForce.privacy = legalPage('privacy', { el: PRIVACY, en: PRIVACY_EN })
  freshReads.length = 0
})

describe('useCheckoutLegalTexts', () => {
  it('names the version held of each text in the order\'s language, reading nothing again', async () => {
    const texts = await legalTexts()

    expect(await texts.versionsFor('el')).toEqual({
      outcome: 'shown',
      documents: [{ slug: 'terms', contentHash: OLD }, { slug: 'privacy', contentHash: PRIVACY }],
    })
    expect(await texts.versionsFor('en')).toEqual({
      outcome: 'shown',
      documents: [{ slug: 'terms', contentHash: OLD }, { slug: 'privacy', contentHash: PRIVACY_EN }],
    })
    expect(freshReads).toEqual([])
    expect(texts.changed.value).toEqual([])
  })

  // The shopper was shown the Greek text in place of an English one; the
  // store has since written one: they have not read it, so no order yet.
  it('reads again a text held with none in the order\'s language, and says it changed when it now has one', async () => {
    held.terms = legalPage('terms', { el: OLD })
    inForce.terms = legalPage('terms', { el: OLD, en: NEW })
    const texts = await legalTexts()

    expect(await texts.versionsFor('en')).toEqual({ outcome: 'changed', documents: ['terms'] })
    expect(texts.changed.value).toEqual(['terms'])
    expect(freshReads).toEqual(['terms'])

    // The notice links it; the shopper's next submit accepts it as it is.
    expect(await texts.versionsFor('en')).toEqual({
      outcome: 'shown',
      documents: [{ slug: 'terms', contentHash: NEW }, { slug: 'privacy', contentHash: PRIVACY_EN }],
    })
    expect(texts.changed.value).toEqual([])
    expect(freshReads).toEqual(['terms'])
  })

  it('refuses the order when the store has no text in its language, read past the cache', async () => {
    held.privacy = legalPage('privacy', { el: PRIVACY })
    inForce.privacy = legalPage('privacy', { el: PRIVACY })
    const texts = await legalTexts()

    expect(await texts.versionsFor('en')).toEqual({ outcome: 'unavailable', document: 'privacy' })
    expect(freshReads).toEqual(['privacy'])
  })

  // The read that found privacy missing also found a terms text the
  // shopper was never shown: once privacy has a text again, the notice
  // links both, not privacy alone.
  it('links a text that changed in the read that found another missing, on the submit after it', async () => {
    held.terms = legalPage('terms', { el: OLD })
    held.privacy = legalPage('privacy', { el: PRIVACY })
    inForce.terms = legalPage('terms', { el: OLD, en: NEW })
    inForce.privacy = legalPage('privacy', { el: PRIVACY })
    const texts = await legalTexts()

    expect(await texts.versionsFor('en')).toEqual({ outcome: 'unavailable', document: 'privacy' })
    expect(freshReads).toEqual(['terms', 'privacy'])

    inForce.privacy = legalPage('privacy', { el: PRIVACY, en: PRIVACY_EN })
    expect(await texts.versionsFor('en')).toEqual({ outcome: 'changed', documents: ['terms', 'privacy'] })
    expect(texts.changed.value).toEqual(['terms', 'privacy'])
    expect(freshReads).toEqual(['terms', 'privacy', 'privacy'])

    expect(await texts.versionsFor('en')).toEqual({
      outcome: 'shown',
      documents: [{ slug: 'terms', contentHash: NEW }, { slug: 'privacy', contentHash: PRIVACY_EN }],
    })
  })

  it('refuses the order when the store has no such page at all', async () => {
    held.terms = { page: null }
    inForce.terms = { page: null }
    const texts = await legalTexts()

    expect(await texts.versionsFor('el')).toEqual({ outcome: 'unavailable', document: 'terms' })
  })

  // The checkout's first read failed: the page showed no version the one
  // read now could differ from, and the links lead to the text read now.
  it('sends the version read past the cache of a text whose first read failed', async () => {
    held.terms = 'fails'
    inForce.terms = legalPage('terms', { el: NEW })
    const texts = await legalTexts()

    expect(await texts.versionsFor('el')).toEqual({
      outcome: 'shown',
      documents: [{ slug: 'terms', contentHash: NEW }, { slug: 'privacy', contentHash: PRIVACY }],
    })
  })

  it('rejects when a text cannot be read past the cache either', async () => {
    held.terms = 'fails'
    inForce.terms = 'fails'
    const texts = await legalTexts()

    await expect(texts.versionsFor('el')).rejects.toMatchObject({ statusCode: 503 })
  })

  describe('after Django refused the order for a text no longer in force', () => {
    it('links the texts it named and sends their version in force on the next submit', async () => {
      inForce.privacy = legalPage('privacy', { el: NEW, en: PRIVACY_EN })
      const texts = await legalTexts()

      await texts.refusedAsChanged(['privacy'])

      expect(texts.changed.value).toEqual(['privacy'])
      expect(freshReads).toEqual(['privacy'])
      expect(await texts.versionsFor('el')).toEqual({
        outcome: 'shown',
        documents: [{ slug: 'terms', contentHash: OLD }, { slug: 'privacy', contentHash: NEW }],
      })
      expect(freshReads).toEqual(['privacy'])
      expect(texts.changed.value).toEqual([])
    })

    it('reads them on the next submit when the read after the refusal failed, and sends what it reads', async () => {
      inForce.privacy = 'fails'
      const texts = await legalTexts()
      await texts.refusedAsChanged(['privacy'])

      inForce.privacy = legalPage('privacy', { el: NEW })
      const versions = await texts.versionsFor('el')

      // The notice already links it as changed: this submit accepts the
      // version it reads, and is not refused a second time.
      expect(versions).toEqual({
        outcome: 'shown',
        documents: [{ slug: 'terms', contentHash: OLD }, { slug: 'privacy', contentHash: NEW }],
      })
      expect(texts.changed.value).toEqual([])
    })

    it('reads every text again when Django named none it knows', async () => {
      const texts = await legalTexts()

      await texts.refusedAsChanged(['cookies'])

      expect(texts.changed.value).toEqual(['terms', 'privacy'])
      expect([...freshReads].sort()).toEqual(['privacy', 'terms'])
    })
  })

  // Django found no text of it in the order's language, though one was
  // held: the next submit reads it again and refuses in the page while
  // there is still none, rather than send the held version to be refused.
  it('reads again a text Django found unavailable, and refuses the order in the page while it still is', async () => {
    inForce.privacy = legalPage('privacy', { en: PRIVACY_EN })
    const texts = await legalTexts()

    texts.refusedAsUnavailable(['privacy'])

    expect(await texts.versionsFor('el')).toEqual({ outcome: 'unavailable', document: 'privacy' })
    expect(freshReads).toEqual(['privacy'])
  })

  // The checkout's payload carries no legal text: the versions alone, read
  // in the browser (`server: false`), so its server render waits for
  // neither page.
  it('holds the versions of each text alone, not the page they came with', async () => {
    await legalTexts()

    expect(useNuxtData(KEY('terms')).data.value).toEqual({ el: OLD, en: OLD })
    expect(useNuxtData(KEY('privacy')).data.value).toEqual({ el: PRIVACY, en: PRIVACY_EN })
  })

  // A submit while the first read is still in flight reads the text past the
  // cache; the first read, settling after it with the older version, must
  // not replace the version the order sends next.
  it('keeps the version read past the cache over a first read that settles after it', async () => {
    let settle!: (page: ContentPageResponse) => void
    held.terms = new Promise<ContentPageResponse>((resolve) => {
      settle = resolve
    })
    inForce.terms = legalPage('terms', { el: NEW })
    const texts = await mountLegalTexts()
    await settled('privacy')

    expect(await texts.versionsFor('el')).toEqual({
      outcome: 'shown',
      documents: [{ slug: 'terms', contentHash: NEW }, { slug: 'privacy', contentHash: PRIVACY }],
    })

    settle(legalPage('terms', { el: OLD }))
    await settled('terms')

    expect(await texts.versionsFor('el')).toEqual({
      outcome: 'shown',
      documents: [{ slug: 'terms', contentHash: NEW }, { slug: 'privacy', contentHash: PRIVACY }],
    })
    expect(freshReads).toEqual(['terms'])
  })
})
