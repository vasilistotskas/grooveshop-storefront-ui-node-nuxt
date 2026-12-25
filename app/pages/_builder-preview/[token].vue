<script lang="ts" setup>
// A share-preview link (`/_builder/preview/<token>?page=<slug>`): the store's
// page drawn from the drafts frozen in the link, for someone without an
// account. The path is set here rather than by the file's place so that the
// editor's own page (`/_builder`) stays a page of its own, not a parent route.
// Not part of the cached storefront: no route rule gives it a cache, so every
// request is private (`isPrivatePageResponse`), and `robots: false` keeps it
// out of indexes and the sitemap.
definePageMeta({
  layout: 'default',
  // Its path is a preview's share token: no sign-in page's address carries it back.
  signInReturn: 'nowhere',
  path: '/_builder/preview/:token',
})
defineRouteRules({
  robots: false,
})

const { t, locale } = useStoreI18n('pages/_builder-preview/[token]')
const route = useRoute()
const tenantStore = useTenantStore()

const token = String(route.params.token)
const page = typeof route.query[BUILDER_SHARE_PAGE_QUERY] === 'string' ? route.query[BUILDER_SHARE_PAGE_QUERY] : 'home'

// A template every blog post draws is drawn on the store's newest post, by
// the store's own post body, which asks for the post it draws.
const onBlogPosts = layoutRecordKind(page) === 'blogPost'
const { record: post, status: postStatus, refresh: refreshPost, loaded } = useBuilderPreviewRecord(onBlogPosts ? 'blogPost' : undefined)

// The answer is what `POST /api/builder/preview` gives the editor's canvas, so
// it goes where the canvas puts it: `useBuilderPage` and `useNavigation` read
// it from there. It is set before the body is set up (this awaits), and it
// travels in the server payload, so the page hydrates as rendered.
const preview = useBuilderCanvasPreview()
const { data, error } = await useApi<BuilderPreviewResponse>(`/api/builder/shared/${encodeURIComponent(token)}`, {
  key: `builder-share-${token}-${page}-${locale.value}`,
  query: { [BUILDER_SHARE_PAGE_QUERY]: page },
})
preview.value = data.value ?? null

const gone = computed(() => error.value !== undefined && error.value !== null)
// The share route's two refusals mean this link shows nothing: 404 (Django's
// `preview_link_expired` or `page_not_published`) and 400 (a token or page with
// a shape no link has). Both get the expired state, with a 404. Anything else,
// a 422 for a Django answer that broke the contract included, is a failure of
// ours or Django's: "unavailable, try again", with a 503.
const LINK_REFUSALS: ReadonlySet<number> = new Set([400, 404])
const refused = computed(() => LINK_REFUSALS.has(error.value?.status ?? 0))
const body = computed(() => builderShareBody(page))
const component = computed(() => resolvePage(body.value.key, tenantStore.schemaName))

// Asked for beside the link, before either is awaited.
await loaded
const bodyProps = computed(() => onBlogPosts && post.value ? { ...body.value.props, postId: post.value.id } : body.value.props)
// The post a template every blog post draws is shown on is still being read
// (a retry), could not be read, or the store has none: a failure says so and
// offers another try, and only a list read in full says there is no post.
const findingPost = computed(() => onBlogPosts && (postStatus.value === 'pending' || postStatus.value === 'idle'))
const postFailed = computed(() => onBlogPosts && postStatus.value === 'error')
const noPost = computed(() => onBlogPosts && postStatus.value === 'success' && !post.value)

if (import.meta.server && (gone.value || postFailed.value)) {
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
      <div
        v-if="findingPost"
        class="grid min-h-96 place-items-center"
        role="status"
      >
        <span class="flex items-center gap-2 text-sm text-muted">
          <UIcon
            name="i-lucide-loader-circle"
            class="size-5 animate-spin"
          />
          {{ t('findingPost') }}
        </span>
      </div>
      <UEmpty
        v-else-if="postFailed"
        class="min-h-96"
        icon="i-lucide-newspaper"
        :title="t('postFailed.title')"
        :description="t('postFailed.description')"
        :actions="[{ label: t('postFailed.retry'), color: 'neutral', variant: 'outline', onClick: refreshPost }]"
      />
      <UEmpty
        v-else-if="noPost"
        class="min-h-96"
        icon="i-lucide-newspaper"
        :title="t('noPost.title')"
        :description="t('noPost.description')"
      />
      <component
        :is="component"
        v-else
        v-bind="bodyProps"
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
  noPost:
    title: Δεν υπάρχει άρθρο για προεπισκόπηση
    description: Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog, και το κατάστημα δεν έχει δημοσιεύσει ακόμη άρθρο.
  findingPost: Φορτώνεται το άρθρο της προεπισκόπησης…
  postFailed:
    title: Το άρθρο για την προεπισκόπηση δεν φορτώθηκε
    description: Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog, και τα άρθρα του καταστήματος δεν φορτώθηκαν.
    retry: Δοκιμή ξανά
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
  noPost:
    title: No post to preview on
    description: This page is shown inside every blog post, and the store hasn't published a post yet.
  findingPost: Loading the post to preview on…
  postFailed:
    title: The post to preview on didn't load
    description: This page is shown inside every blog post, and the store's posts couldn't be loaded.
    retry: Try again
</i18n>
