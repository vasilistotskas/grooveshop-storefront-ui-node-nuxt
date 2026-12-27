<script lang="ts" setup>
/**
 * The reviews of a product page, whatever store draws it: the summary
 * and the way to write one on one side, the reviews on the other, side
 * by side once the section itself is wide enough (a container query, so
 * it fits a full-width band and a narrower column alike) and stacked
 * below that.
 *
 * `id="reviews"` is what the rating beside the product's title links to.
 *
 * Under the heading, once there is a review to read, the page says whether
 * and how reviews come from people who bought the product
 * (`Product/Reviews/Origin`).
 *
 * `#write-review` is the link the delivery e-mails carry: it scrolls to the
 * summary and the way to write, opens the review sheet for a signed-in
 * shopper and sends a guest to sign in and back to the same fragment.
 *
 * A signed-in shopper writes (or edits) in the review sheet, mounted on
 * first use; a guest is sent to sign in and brought back here. The
 * parent owns the first page of reviews (it feeds Schema.org) and
 * refreshes it, and the product's average, when `changed` fires.
 */
const props = defineProps<{
  /** What the section reads of the product page's: the summary's figures and which product a review is of. */
  product: Pick<ProductRetrieve, 'id' | 'mainImagePath' | 'reviewAverage' | 'reviewCount' | 'ratingDistribution'>
  productName: string
  firstPage: ListProductReviewsResponse | null | undefined
}>()

const emit = defineEmits<{
  changed: []
}>()

const { t } = useStoreI18n('components/Product/Reviews/Section')
const { notify } = useApiError()
const { accountSession } = useUserStore()
const route = useRoute()
const localePath = useLocalePath()
const { authLink } = useAuthLinks()
const { user, loggedIn } = useUserSession()
const { currentRoute } = useRouter()
// The page as it opened: the link of an email moves nobody who has gone on to another.
const signedIn = useSignedInAt(currentRoute.value)
const reviewsEnabled = useStoreFeature('productReviews')

const WRITE_REVIEW_HASH = '#write-review'

const headingId = useId()

const ownReviewUrl = `/api/products/reviews/${props.product.id}/user-product-review`

// User-specific data: client-side only.
const { data: userProductReview, status: reviewStatus, refresh: refreshUserProductReview }
  = useLazyApi<GetUserProductReviewResponse>(ownReviewUrl, {
    key: `productReviews${props.product.id}${user.value?.id}`,
    method: 'GET',
    // A store with reviews off has no review of the shopper to show.
    enabled: () => loggedIn.value && reviewsEnabled.value,
    server: false,
  })

// `enabled` only blocks a request, it never starts one: a product page is
// served from a cache that knows no shopper, so the session can arrive after
// setup, and the review the shopper wrote must be fetched then.
watch(loggedIn, (signedIn) => {
  if (signedIn) void refreshUserProductReview()
  else userProductReview.value = sheetReview.value = undefined
})

const userHadReviewed = computed(() => !!userProductReview.value)

const sheetMounted = ref(false)
const sheetOpen = ref(false)
const opening = ref(false)
/** The sheet's own copy, which an answer to the page's request, still on its way, cannot replace. */
const sheetReview = shallowRef<ProductReviewDetail>()
const busy = computed(() => opening.value || reviewStatus.value === 'pending')

/**
 * The sheet opens on the review as Django has it now: the page may have been
 * open for long, and what the shopper asked for on another page (to be told of
 * an answer, or no more emails) must not be undone by an edit made here.
 */
async function openSheet() {
  if (opening.value) return
  opening.value = true
  const askedIn = accountSession()
  try {
    const review = await $api<GetUserProductReviewResponse>(ownReviewUrl, { method: 'GET' })
    if (accountSession() !== askedIn) return
    sheetReview.value = review ?? undefined
    sheetMounted.value = true
    sheetOpen.value = true
  }
  catch (error) {
    log.error({ action: 'review:load', error, requestId: requestIdOf(error) })
    notify('review:load', error, { title: t('load_error') })
  }
  finally {
    opening.value = false
  }
}

async function onReviewChanged() {
  await refreshUserProductReview()
  emit('changed')
}

/** Sign in, then come back to this page at `hash` (`useAuthLinks().authLink`). */
const signInThenTo = (hash: string) => localePath(authLink(RedirectToURLs.LOGIN_URL, { hash }))

/** A guest is sent to sign in, and brought back to the reviews. */
const signInToReview = computed(() => signInThenTo('#reviews'))

onMounted(() => {
  if (route.hash !== WRITE_REVIEW_HASH || !reviewsEnabled.value) return
  signedIn().then(async (member) => {
    if (member) await openSheet()
    else if (member === false) await navigateTo(signInThenTo(WRITE_REVIEW_HASH))
  }).catch(() => {})
})
</script>

<template>
  <section
    id="reviews"
    :aria-labelledby="headingId"
    class="@container"
  >
    <div
      class="
        grid grid-cols-1 gap-6
        @3xl:grid-cols-[20rem_1fr] @3xl:gap-16
      "
    >
      <div
        id="write-review"
        class="flex flex-col items-start gap-4"
      >
        <h2
          :id="headingId"
          class="
            font-display text-[1.625rem] font-bold tracking-[-0.02em]
            text-highlighted
            @3xl:text-[2rem]
          "
        >
          {{ t('title') }}
        </h2>
        <ProductReviewsOrigin v-if="product.reviewCount > 0" />
        <ProductReviewsOverview
          :average="product.reviewAverage"
          :count="product.reviewCount"
          :distribution="product.ratingDistribution"
        />
        <!-- Busy, never disabled: a disabled button loses the focus, and the
             sheet gives it back to what had it as it opened. -->
        <UButton
          v-if="loggedIn"
          :label="userHadReviewed ? t('update_review') : t('write_review')"
          :aria-busy="busy"
          color="secondary"
          :icon="busy ? 'i-lucide-loader-circle' : 'i-lucide-pen-line'"
          :ui="{ leadingIcon: busy ? 'animate-spin' : '' }"
          class="mt-1.5 min-h-11"
          @click="openSheet"
        />
        <UButton
          v-else
          :label="t('sign_in_to_write')"
          color="secondary"
          icon="i-lucide-pen-line"
          :to="signInToReview"
          class="mt-1.5 min-h-11 max-w-full"
          :ui="{ label: 'whitespace-normal' }"
        />
      </div>

      <ProductReviewsList
        v-if="product.reviewCount > 0"
        :product-id="product.id"
        :first-page="firstPage"
      />
    </div>

    <LazyProductReview
      v-if="loggedIn && sheetMounted"
      v-model:open="sheetOpen"
      :user-product-review="sheetReview"
      :user-had-reviewed="!!sheetReview"
      :product="product"
      :product-name="productName"
      @add-existing-review="onReviewChanged"
      @update-existing-review="onReviewChanged"
      @delete-existing-review="onReviewChanged"
    />
  </section>
</template>

<i18n lang="yaml">
el:
  title: Αξιολογήσεις
  write_review: Γράψε κριτική
  update_review: Ενημέρωση κριτικής
  sign_in_to_write: Συνδέσου για να γράψεις κριτική
  load_error: Η φόρμα της κριτικής δεν άνοιξε
en:
  title: Reviews
  write_review: Write a review
  update_review: Update your review
  sign_in_to_write: Sign in to write a review
  load_error: The review form did not open
</i18n>
