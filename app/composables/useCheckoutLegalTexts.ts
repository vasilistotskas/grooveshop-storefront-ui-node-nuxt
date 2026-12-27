import { zCheckoutLegalDocumentEnum } from '~~/shared/openapi/zod.gen'

/**
 * What the order says about the legal texts the shopper was shown
 * (`legalDocuments`, django #1140). A gift card purchase says the same
 * (`useGiftCardPurchase`): what follows of the checkout and its order holds
 * for the gift card page and its purchase.
 *
 * The checkout's terms notice, beside the order button, links the terms of
 * use and the privacy policy: Django's `CHECKOUT_CONSENT_SLUGS`, the
 * generated `zCheckoutLegalDocumentEnum`. The content page names the
 * version of its text in each language (`contentHashes`, a language with
 * no text left out); the order sends the one of its own language, the
 * page's (`X-Language`), and Django refuses it with a 409 when it is not
 * the version in force.
 *
 * The checkout reads only those versions, in the browser and under its own
 * key, so its server render neither waits for the two pages nor carries
 * their bodies in the payload. It reads them from the same cached route
 * the links' new tab renders, so the two hold the same version, kept
 * current by Django's `page_config` purge about ten seconds after an edit.
 * If that purge fails, the page a link opens (`/terms-of-use`,
 * `/privacy-policy`) can show the old text for an hour or more: its route
 * is cached with `swr: 3600`, which serves an expired copy once more while
 * it refreshes, and Cloudflare keeps its own copy on top. The order sends
 * the version the checkout last read, and Django judges that version
 * against the one in force.
 */
export type ShownLegalTexts
  /** Send these: the version of each text, as the page served it. */
  = | { outcome: 'shown', documents: ShownLegalDocumentRequest[] }
  /**
   * Read again, these texts are in another version than the one the
   * shopper was shown, or now have a text in the order's language they had
   * none in: the notice links them, and no order is placed until the
   * shopper submits again.
   */
    | { outcome: 'changed', documents: CheckoutLegalDocumentEnum[] }
  /**
   * The store has no text of this one in the order's language, read past
   * the cache: Django refuses such an order (`legal_document_unavailable`),
   * so none is sent.
   */
    | { outcome: 'unavailable', document: CheckoutLegalDocumentEnum }

/** A legal text's version in each language it has a text in. */
type Versions = NonNullable<ContentPageDetail['contentHashes']>

const versionsOf = (response: ContentPageResponse): Versions => response.page?.contentHashes ?? {}

export function useCheckoutLegalTexts() {
  const slugs = zCheckoutLegalDocumentEnum.options
  // The versions the cached route serves, which the links show.
  const cached = new Map(slugs.map(slug => [slug, useApi(`/api/content-pages/${slug}`, {
    key: `checkout-legal-versions-${slug}`,
    method: 'GET',
    server: false,
    transform: versionsOf,
  })]))
  // The versions read past the cache, which win over the cached ones: a read
  // of the cached route still in flight when the shopper submits settles
  // after the one past the cache, and never replaces that newer version.
  // Reads past the cache never overlap: an order waits for the one in
  // progress (`reading`) before it starts another.
  const fresh = new Map<CheckoutLegalDocumentEnum, Versions>()

  /** The version held of `slug`'s text in `locale`, if any. */
  const versionOf = (slug: CheckoutLegalDocumentEnum, locale: string): string | undefined =>
    (fresh.get(slug) ?? cached.get(slug)!.data.value)?.[locale]
  /** Whether the shopper was shown a version of `slug`, read and held. */
  const held = (slug: CheckoutLegalDocumentEnum): boolean =>
    fresh.has(slug) || cached.get(slug)!.status.value === 'success'

  // Texts whose version held here Django refused: read again before an
  // order sends one.
  const stale = new Set<CheckoutLegalDocumentEnum>()
  // Texts Django refused as changed, which the notice already links as
  // changed: the shopper's next submit is the new acceptance, so the
  // version read for it is sent, never compared again with the one the
  // page held. A read of them that succeeds ends this.
  const announced = new Set<CheckoutLegalDocumentEnum>()
  // Texts read in another version than the one the shopper was shown, which
  // the notice has not linked yet: the read that found them may also have
  // found another text missing (`unavailable`), and the first later
  // submit that holds every text links them.
  const unannounced = new Set<CheckoutLegalDocumentEnum>()
  // The texts that changed since the shopper was shown them, which the terms
  // notice links until the shopper submits the order again.
  const changed = ref<CheckoutLegalDocumentEnum[]>([])
  // A read past the cache in progress, which an order waits for.
  let reading: Promise<void> | null = null

  /** Reads `documents` from Django past the route's cache (`?fresh=1`). */
  const readFresh = (documents: readonly CheckoutLegalDocumentEnum[]): Promise<void> => {
    const pending = Promise.all(documents.map(slug =>
      $api<ContentPageResponse>(`/api/content-pages/${slug}`, {
        method: 'GET',
        query: { fresh: '1' },
      }),
    )).then((pages) => {
      documents.forEach((slug, index) => {
        fresh.set(slug, versionsOf(pages[index]!))
        stale.delete(slug)
        announced.delete(slug)
      })
    }).finally(() => {
      if (reading === pending) reading = null
    })
    reading = pending
    return pending
  }

  /**
   * The version of each text the order placed in `locale` sends.
   *
   * A text with no version held in `locale` (its page not read yet, absent,
   * or with no text in that language) or one Django refused is read again
   * past the cache first; a failed read rejects, for the caller to tell. A
   * text the shopper was shown in another version, or in no text in their
   * language, comes back `changed`.
   */
  const versionsFor = async (locale: string): Promise<ShownLegalTexts> => {
    await reading?.catch(() => undefined)
    const toRead = slugs.filter(slug => stale.has(slug) || !versionOf(slug, locale))
    if (toRead.length) {
      // What the shopper was shown: a text whose versions were read, in the
      // one held (none when it had no text in their language). One never
      // read showed nothing the read could differ from, and one the notice
      // already links as changed is accepted as it reads now.
      const shown = new Map(toRead
        .filter(slug => held(slug) && !announced.has(slug))
        .map(slug => [slug, versionOf(slug, locale)]))
      await readFresh(toRead)
      toRead
        .filter(slug => shown.has(slug) && shown.get(slug) !== versionOf(slug, locale))
        .forEach(slug => unannounced.add(slug))
      const missing = slugs.find(slug => !versionOf(slug, locale))
      if (missing) return { outcome: 'unavailable', document: missing }
    }
    if (unannounced.size) {
      const moved = slugs.filter(slug => unannounced.has(slug))
      unannounced.clear()
      changed.value = moved
      return { outcome: 'changed', documents: moved }
    }
    changed.value = []
    return {
      outcome: 'shown',
      documents: slugs.map(slug => ({ slug, contentHash: versionOf(slug, locale)! })),
    }
  }

  /** The texts of `documents` Django named, or all when it named none known. */
  const refusedTexts = (documents: readonly string[]): CheckoutLegalDocumentEnum[] => {
    const named = slugs.filter(slug => documents.includes(slug))
    return named.length ? named : [...slugs]
  }

  /**
   * Django refused the order because `documents` are no longer the version
   * in force (`legal_document_changed`): the notice links them, and they are
   * read again past the cache, so the shopper's next submit sends the
   * version in force. A failed read leaves them to be read by that submit.
   */
  const refusedAsChanged = (documents: readonly string[]): Promise<void> => {
    const refused = refusedTexts(documents)
    refused.forEach((slug) => {
      stale.add(slug)
      announced.add(slug)
    })
    changed.value = refused
    return readFresh(refused).catch((error: unknown) => {
      log.warn({ action: 'checkout:legalTexts:freshRead', documents: refused, error })
    })
  }

  /**
   * Django refused the order because the store has no text of `documents`
   * in the order's language (`legal_document_unavailable`): the shopper's
   * next submit reads them again past the cache, and refuses the order in
   * the page while there is still none, rather than send the version held
   * for Django to refuse again.
   */
  const refusedAsUnavailable = (documents: readonly string[]): void => {
    refusedTexts(documents).forEach(slug => stale.add(slug))
  }

  return {
    changed: readonly(changed),
    versionsFor,
    refusedAsChanged,
    refusedAsUnavailable,
  }
}
