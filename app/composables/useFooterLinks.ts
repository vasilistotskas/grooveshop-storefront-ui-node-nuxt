export function useFooterLinks() {
  const { $i18n } = useNuxtApp()
  const t = $i18n.t.bind($i18n)
  const localePath = useLocalePath()
  const { footerColumns } = useNavigation()

  // Feature-gated default links: a footer must never advertise a
  // page the feature gates would 404.
  const giftCardsServing = useGatedRoute('/gift-cards')
  const feedbackEnabled = useStoreFeature('feedback')

  // Published ContentPages (per-tenant CMS pages, e.g. FAQ/shipping info)
  // are always safe to link unconditionally — see useFooterContentPages.
  const { links: contentPageLinks } = useFooterContentPages()

  const contentPagesColumn = computed<FooterLinkColumn | null>(() => {
    if (contentPageLinks.value.length === 0) return null
    return {
      label: t('footer.pages'),
      icon: 'i-heroicons-document-text',
      children: contentPageLinks.value,
    }
  })

  // Operator-configured footer wins (the store's builder footer menu);
  // the code-level columns below are the DEFAULT for a tenant that has
  // published none — which is most of them, so this is the ordinary
  // render path, not a degraded one. It cannot be deleted: a store
  // that has configured nothing still has to reach its terms, privacy
  // and cookies pages.
  //
  // It carries only links EVERY store has. Brand-specific
  // information architecture belongs in the store's footer menu, not here:
  // this list used to include "Όραμα" and a whole Microlearning column,
  // so every tenant's footer advertised another company's product
  // concept and linked to /vision, /what-is-microlearning and
  // /why-microlearning — pages that render an empty body for any tenant
  // without a published layout, i.e. crawlable soft-404s. Webside keeps
  // those links because ``manage.py seed_brand_pages`` publishes both
  // the pages and its footer menu together.
  // /about is layout-driven too, so it 404s for a tenant that has not
  // published one — it belongs in the seeded menu, not the universal
  // default. What remains here are the pages every store always has.
  const defaultColumns = computed<FooterLinkColumn[]>(() => [
    {
      label: t('footer.terms_conditions'),
      icon: 'i-heroicons-rectangle-group',
      children: [
        { label: t('footer.term_of_use'), to: localePath('terms-of-use') },
        { label: t('footer.privacy_policy'), to: localePath('privacy-policy') },
        { label: t('footer.cookies_policy'), to: localePath('cookies-policy') },
      ],
    },
    {
      label: t('footer.help_center'),
      icon: 'i-heroicons-chat-bubble-left-right',
      children: [
        { label: t('footer.contact.us'), to: localePath('contact') },
        ...(feedbackEnabled.value
          ? [{ label: t('footer.feedback'), to: localePath('feedback') }]
          : []),
        ...(giftCardsServing.value
          ? [{ label: t('gift_cards'), to: localePath('gift-cards') }]
          : []),
      ],
    },
  ])

  const columns = computed<FooterLinkColumn[]>(() => {
    const configured = footerColumns.value
    const base = !configured
      ? defaultColumns.value
      : configured.map(column => ({
          nodeId: column.nodeId,
          label: column.label,
          icon: column.icon,
          showsMerchantIdentity: column.showsMerchantIdentity,
          children: column.children.map(child => ({
            nodeId: child.nodeId,
            label: child.label,
            to: child.to ?? child.href ?? '/',
          })),
        }))

    // Drop a ContentPage from the Pages column when the base column set
    // ALREADY links its route, so one destination gets one footer link
    // and the operator's own label and placement win. See
    // dedupeFooterContentPages for why this is conditional on the base
    // carrying the link, and why it compares locale-stripped paths.
    const pagesColumn = contentPagesColumn.value
    if (!pagesColumn) return base

    const children = dedupeFooterContentPages(base, pagesColumn.children)

    return children.length ? [...base, { ...pagesColumn, children }] : base
  })

  // The column the operator marked to carry the seller details (webside draws
  // them under it). -1 when none is marked, and the details keep the bottom bar.
  const merchantIdentityColumnIndex = computed(
    () => columns.value.findIndex(column => column.showsMerchantIdentity),
  )

  return { columns, merchantIdentityColumnIndex }
}
