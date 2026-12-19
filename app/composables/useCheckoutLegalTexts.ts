/**
 * What the order says about the legal texts the shopper was shown
 * (`legalDocuments`, django #1140).
 *
 * The checkout's terms notice, beside the order button, links the terms of
 * use and the privacy policy: Django's `CHECKOUT_CONSENT_SLUGS`, the
 * generated `zCheckoutLegalDocumentEnum`. Their links open the legal routes,
 * which read the content page through the same `legal-page-<slug>` key
 * (`useLegalPageData`), so the version the checkout holds is the one those
 * links lead to. The content page names the version of its text in each
 * language (`contentHashes`, a language with no text left out); the order
 * sends the one of its own language, the page's (`X-Language`), and Django
 * refuses it with a 409 when it is not the version in force.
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

export function useCheckoutLegalTexts() {
  const slugs = zCheckoutLegalDocumentEnum.options
  const readers = new Map(slugs.map(slug => [slug, useLegalPageData(slug)]))
  const reader = (slug: CheckoutLegalDocumentEnum) => readers.get(slug)!

  /** The version held of `slug`'s text in `locale`, if any. */
  const versionOf = (slug: CheckoutLegalDocumentEnum, locale: string): string | undefined =>
    reader(slug).data.value?.page?.contentHashes?.[locale]

  // Texts whose version held here Django refused as no longer in force: read
  // again before an order sends one.
  const stale = new Set<CheckoutLegalDocumentEnum>()
  // The texts that changed since the shopper was shown them, which the terms
  // notice links until the shopper submits the order again.
  const changed = ref<CheckoutLegalDocumentEnum[]>([])
  // A read past the cache in progress, which an order waits for.
  let reading: Promise<void> | null = null

  /**
   * Reads `documents` from Django past the route's cache (`?fresh=1`) into
   * the key the legal routes read, so the version held is the one in force.
   */
  const readFresh = (documents: readonly CheckoutLegalDocumentEnum[]): Promise<void> => {
    const read = Promise.all(documents.map(slug =>
      $api<ContentPageResponse>(`/api/content-pages/${slug}`, {
        method: 'GET',
        query: { fresh: '1' },
      }),
    )).then((pages) => {
      documents.forEach((slug, index) => {
        reader(slug).data.value = pages[index]!
        stale.delete(slug)
      })
    }).finally(() => {
      if (reading === read) reading = null
    })
    reading = read
    return read
  }

  /**
   * The version of each text the order placed in `locale` sends.
   *
   * A text with no version held in `locale` (its page not read, absent, or
   * with no text in that language) or one Django refused is read again past
   * the cache first; a failed read rejects, for the caller to tell. A text
   * the shopper was shown in another version, or in no text in their
   * language, comes back `changed`.
   */
  const versionsFor = async (locale: string): Promise<ShownLegalTexts> => {
    await reading?.catch(() => undefined)
    const toRead = slugs.filter(slug => stale.has(slug) || !versionOf(slug, locale))
    if (toRead.length) {
      // What the shopper was shown: a text whose page was read, in the
      // version held (none when it had no text in their language). A page
      // never read showed nothing the read could differ from.
      const shown = new Map(toRead
        .filter(slug => reader(slug).status.value === 'success')
        .map(slug => [slug, versionOf(slug, locale)]))
      await readFresh(toRead)
      const missing = slugs.find(slug => !versionOf(slug, locale))
      if (missing) return { outcome: 'unavailable', document: missing }
      const moved = toRead.filter(slug => shown.has(slug) && shown.get(slug) !== versionOf(slug, locale))
      if (moved.length) {
        changed.value = moved
        return { outcome: 'changed', documents: moved }
      }
    }
    changed.value = []
    return {
      outcome: 'shown',
      documents: slugs.map(slug => ({ slug, contentHash: versionOf(slug, locale)! })),
    }
  }

  /**
   * Django refused the order because `documents` are no longer the version
   * in force (`legal_document_changed`): the notice links them, and they are
   * read again past the cache, so the shopper's next submit sends the
   * version in force. A failed read leaves them to be read by that submit.
   */
  const refusedAsChanged = (documents: readonly string[]): Promise<void> => {
    const named = slugs.filter(slug => documents.includes(slug))
    const refused = named.length ? named : [...slugs]
    refused.forEach(slug => stale.add(slug))
    changed.value = refused
    return readFresh(refused).catch((error: unknown) => {
      log.warn({ action: 'checkout:legalTexts:freshRead', documents: refused, error })
    })
  }

  return {
    changed: readonly(changed),
    versionsFor,
    refusedAsChanged,
  }
}
