<script lang="ts" setup>
import { localeFromPath } from '~~/shared/i18n/localeFromPath'

// A share-preview link (`/_builder/preview/<token>?page=<slug>`): opened, it
// moves to the page's own address, `/_builder/preview/<token>/<slug>`, because a
// list and the search write their state in the query, `?page=2` included, and
// would leave the link without its page. The store's page drawn from the drafts frozen in the link, for someone without an
// account. The path is set here rather than by the file's place so that the
// editor's own page (`/_builder`) stays a page of its own, not a parent route.
// Not part of the cached storefront: no route rule gives it a cache, so every
// request is private (`isPrivatePageResponse`), and `robots: false` keeps it
// out of indexes and the sitemap.
definePageMeta({
  layout: 'default',
  // Its path is a preview's share token: no sign-in page's address carries it back.
  signInReturn: 'nowhere',
  path: '/_builder/preview/:token/:page?',
  middleware: async (to) => {
    if (!('page' in to.params && to.params.page)) {
      const { [BUILDER_SHARE_PAGE_QUERY]: page, ...query } = to.query
      const slug = typeof page === 'string' && page ? page : 'home'
      // The link's own path, its language with it.
      const path = [to.path, encodeURIComponent(slug)].join('/')
      return navigateTo({ path, query }, { replace: true })
    }
    const token = String(to.params.token)
    const page = String(to.params.page)
    const locale = localeFromPath(to.path)
    // No link shows a page that is somebody's own.
    if (isPrivatePageKey(page)) throw pageError({ status: 404 })
    // Beside the link, not after it: the page takes this answer.
    if (import.meta.server) useBuilderPreviewRecord(layoutRecordKind(page), locale)
    // Read BEFORE the layout draws: the header and footer call `useNavigation`,
    // which reads `useBuilderCanvasPreview`. Setting it in the page's setup ran
    // after the layout's navbar had already rendered the published menu on the
    // server while the browser hydrated with the preview from the payload.
    await loadBuilderSharePreview(token, page, locale)
  },
})
defineRouteRules({
  robots: false,
})

const { t, locale } = useStoreI18n('pages/_builder-preview/[token]')
const route = useRoute()
const tenantStore = useTenantStore()

const token = String(route.params.token)
const page = String(route.params.page)

// Chrome gives a page that was left back as it stood: the link is asked for again, since it may be revoked by now.
if (import.meta.client) {
  useEventListener(window, 'pageshow', ({ persisted }) => {
    if (persisted) window.location.reload()
  })
}

// A template the page of every record draws (a product, a blog post) is drawn
// on the store's newest, by the store's own body for it, which asks for the
// record it draws.
const recordKind = layoutRecordKind(page)
const { record, status: recordStatus, refresh: refreshRecord, loaded } = useBuilderPreviewRecord(recordKind)

const { data: preview, error } = useBuilderSharePreview(token, page, locale.value)
/** What a section shows could not be read: an empty place there is not what was shared. */
const readFailed = computed(() => !!preview.value && previewReadFailed(preview.value))

const gone = computed(() => error.value !== undefined && error.value !== null)
// The share route's two refusals mean this link shows nothing: 404 (Django's
// `preview_link_expired` or `page_not_published`) and 400 (a token or page with
// a shape no link has). Both get the expired state, with a 404. Anything else,
// a 422 for a Django answer that broke the contract included, is a failure of
// ours or Django's: "unavailable, try again", with a 503.
const LINK_REFUSALS: ReadonlySet<number> = new Set([400, 404])
const refused = computed(() => LINK_REFUSALS.has(error.value?.status ?? 0))
const body = computed(() => builderShareBody(page, record.value))
const component = computed(() => resolvePage(body.value.key, tenantStore.schemaName))

await loaded
// The record such a template is shown on is still being read (a retry), could
// not be read, or the store has none: a failure says so and offers another
// try, and only a list read in full says there is none.
const findingRecord = computed(() => recordKind !== undefined && (recordStatus.value === 'pending' || recordStatus.value === 'idle'))
const recordFailed = computed(() => recordKind !== undefined && recordStatus.value === 'error')
const noRecord = computed(() => recordKind !== undefined && recordStatus.value === 'success' && !record.value)

if (import.meta.server && (gone.value || recordFailed.value)) {
  setResponseStatus(useRequestEvent()!, refused.value ? 404 : 503)
}
</script>

<template>
  <div>
    <UEmpty
      v-if="gone"
      class="min-h-96"
      icon="i-lucide-link-2-off"
      :title="refused ? t('expired.title') : t('unavailable.title')"
      :description="refused ? t('expired.description') : t('unavailable.description')"
    />
    <template v-else>
      <UAlert
        icon="i-lucide-eye"
        color="neutral"
        variant="subtle"
        :title="t('banner.title')"
        :description="t('banner.description')"
        class="rounded-none"
      />
      <UAlert
        v-if="readFailed"
        icon="i-lucide-triangle-alert"
        color="warning"
        variant="subtle"
        :title="t('readFailed.title')"
        :description="t('readFailed.description')"
        class="rounded-none"
      />
      <div
        v-if="findingRecord"
        class="grid min-h-96 place-items-center"
        role="status"
      >
        <span class="flex items-center gap-2 text-sm text-muted">
          <UIcon
            name="i-lucide-loader-circle"
            class="size-5 animate-spin"
          />
          {{ t(`records.${recordKind}.finding`) }}
        </span>
      </div>
      <UEmpty
        v-else-if="recordFailed"
        class="min-h-96"
        icon="i-lucide-rotate-cw"
        :title="t(`records.${recordKind}.failed.title`)"
        :description="t(`records.${recordKind}.failed.description`)"
        :actions="[{ label: t('retry'), color: 'neutral', variant: 'outline', onClick: refreshRecord }]"
      />
      <UEmpty
        v-else-if="noRecord"
        class="min-h-96"
        icon="i-lucide-circle-off"
        :title="t(`records.${recordKind}.none.title`)"
        :description="t(`records.${recordKind}.none.description`)"
      />
      <component
        :is="component"
        v-else
        v-bind="body.props"
      />
    </template>
  </div>
</template>

<i18n lang="yaml">
el:
  banner:
    title: Κοινή προεπισκόπηση
    description: Βλέπετε αλλαγές που δεν έχουν δημοσιευτεί ακόμη. Ο σύνδεσμος λήγει και δεν είναι δημόσια σελίδα του καταστήματος.
  expired:
    title: Ο σύνδεσμος δεν ισχύει πια
    description: Ο σύνδεσμος έχει λήξει, έχει ανακληθεί ή η σελίδα δεν υπάρχει. Ζητήστε νέο σύνδεσμο από όποιον σας τον έστειλε.
  unavailable:
    title: Η προεπισκόπηση δεν φορτώθηκε
    description: Δεν ήταν δυνατή η σύνδεση με το κατάστημα. Δοκιμάστε ξανά σε λίγο.
  readFailed:
    title: Κάποια στοιχεία δεν φορτώθηκαν
    description: Μια ενότητα της σελίδας, της κεφαλίδας ή του υποσέλιδου μπορεί να λείπει ή να φαίνεται άδεια. Φορτώστε ξανά τη σελίδα σε λίγο.
  retry: Δοκιμή ξανά
  records:
    product:
      none:
        title: Δεν υπάρχει προϊόν για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε προϊόν, και το κατάστημα δεν έχει ακόμη προϊόντα.
      finding: Φορτώνεται το προϊόν της προεπισκόπησης…
      failed:
        title: Το προϊόν για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε προϊόν, και τα προϊόντα του καταστήματος δεν φορτώθηκαν.
    category:
      none:
        title: Δεν υπάρχει κατηγορία για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία προϊόντων, και καμία κατηγορία του καταστήματος δεν έχει ακόμη προϊόντα.
      finding: Φορτώνεται η κατηγορία της προεπισκόπησης…
      failed:
        title: Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία προϊόντων, και οι κατηγορίες του καταστήματος δεν φορτώθηκαν.
    blogPost:
      none:
        title: Δεν υπάρχει άρθρο για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog, και το κατάστημα δεν έχει δημοσιεύσει ακόμη άρθρο.
      finding: Φορτώνεται το άρθρο της προεπισκόπησης…
      failed:
        title: Το άρθρο για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog, και τα άρθρα του καταστήματος δεν φορτώθηκαν.
    blogCategory:
      none:
        title: Δεν υπάρχει κατηγορία Blog για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία του Blog, και καμία κατηγορία δεν έχει ακόμη άρθρα.
      finding: Φορτώνεται η κατηγορία της προεπισκόπησης…
      failed:
        title: Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία του Blog, και οι κατηγορίες του Blog δεν φορτώθηκαν.
    blogAuthor:
      none:
        title: Δεν υπάρχει συντάκτης για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε συντάκτη του Blog, και κανένας συντάκτης δεν έχει ακόμη άρθρα.
      finding: Φορτώνεται ο συντάκτης της προεπισκόπησης…
      failed:
        title: Ο συντάκτης για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε συντάκτη του Blog, και οι συντάκτες του καταστήματος δεν φορτώθηκαν.
    contentPage:
      none:
        title: Δεν υπάρχει κείμενο για προεπισκόπηση
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κείμενο του καταστήματος, και κανένα δεν έχει δημοσιευτεί ακόμη.
      finding: Φορτώνεται το κείμενο της προεπισκόπησης…
      failed:
        title: Το κείμενο για την προεπισκόπηση δεν φορτώθηκε
        description: Αυτή η σελίδα εμφανίζεται σε κάθε κείμενο του καταστήματος, και τα κείμενα δεν φορτώθηκαν.
en:
  banner:
    title: Shared preview
    description: You're looking at changes that aren't published yet. The link expires and isn't a public page of the store.
  expired:
    title: This link is no longer valid
    description: The link has expired, was revoked, or the page doesn't exist. Ask whoever sent it for a new one.
  unavailable:
    title: The preview didn't load
    description: The store couldn't be reached. Try again in a moment.
  readFailed:
    title: Some content didn't load
    description: A section of the page, the header or the footer may be missing or look empty. Reload the page in a moment.
  retry: Try again
  records:
    product:
      none:
        title: No product to preview on
        description: This page is shown on every product, and the store has no products yet.
      finding: Loading the product to preview on…
      failed:
        title: The product to preview on didn't load
        description: This page is shown on every product, and the store's products couldn't be loaded.
    category:
      none:
        title: No category to preview on
        description: This page is shown on every product category, and none of the store's categories has products yet.
      finding: Loading the category to preview on…
      failed:
        title: The category to preview on didn't load
        description: This page is shown on every product category, and the store's categories couldn't be loaded.
    blogPost:
      none:
        title: No post to preview on
        description: This page is shown inside every blog post, and the store hasn't published a post yet.
      finding: Loading the post to preview on…
      failed:
        title: The post to preview on didn't load
        description: This page is shown inside every blog post, and the store's posts couldn't be loaded.
    blogCategory:
      none:
        title: No blog category to preview on
        description: This page is shown on every blog category, and no category has posts yet.
      finding: Loading the category to preview on…
      failed:
        title: The blog category to preview on didn't load
        description: This page is shown on every blog category, and the blog's categories couldn't be loaded.
    blogAuthor:
      none:
        title: No author to preview on
        description: This page is shown on every blog author, and no author has posts yet.
      finding: Loading the author to preview on…
      failed:
        title: The author to preview on didn't load
        description: This page is shown on every blog author, and the store's authors couldn't be loaded.
    contentPage:
      none:
        title: No text to preview on
        description: This page is shown on every text of the store, and none has been published yet.
      finding: Loading the text to preview on…
      failed:
        title: The text to preview on didn't load
        description: This page is shown on every text of the store, and the texts couldn't be loaded.
</i18n>
