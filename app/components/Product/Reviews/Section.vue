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
 * and how reviews come from people who bought the product (Directive
 * 2005/29/EC art. 7(6); ν. 2251/1994 art. 9ε(6)): every published review was
 * approved by the store, and only the badged ones are from a buyer
 * (`isVerifiedPurchase`). Both sentences are locked
 * (`shared/constants/lockedTexts.ts`).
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
const route = useRoute()
const localePath = useLocalePath()
const { authLink } = useAuthLinks()
const { user, loggedIn, ready } = useUserSession()
const reviewsEnabled = useStoreFeature('productReviews')

const WRITE_REVIEW_HASH = '#write-review'

const headingId = useId()

// User-specific data: client-side only.
const { data: userProductReview, status: reviewStatus, refresh: refreshUserProductReview }
  = useLazyApi<GetUserProductReviewResponse>(`/api/products/reviews/${props.product.id}/user-product-review`, {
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
  else userProductReview.value = undefined
})

const userHadReviewed = computed(() => !!userProductReview.value)

const sheetMounted = ref(false)
const sheetOpen = ref(false)

function openSheet() {
  sheetMounted.value = true
  sheetOpen.value = true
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
  // A cached page knows no shopper: wait for the session before deciding
  // between the sheet and the sign-in.
  until(ready).toBe(true).then(async () => {
    if (loggedIn.value) openSheet()
    else await navigateTo(signInThenTo(WRITE_REVIEW_HASH))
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
        grid gap-6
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
        <p
          v-if="product.reviewCount > 0"
          class="text-sm text-toned"
          data-testid="review-origin"
        >
          {{ t('origin') }}
        </p>
        <ProductReviewsOverview
          :average="product.reviewAverage"
          :count="product.reviewCount"
          :distribution="product.ratingDistribution"
        />
        <UButton
          v-if="loggedIn"
          :label="userHadReviewed ? t('update_review') : t('write_review')"
          :loading="reviewStatus === 'pending'"
          color="secondary"
          icon="i-lucide-pen-line"
          class="mt-1.5 min-h-11"
          @click="openSheet"
        />
        <UButton
          v-else
          :label="t('sign_in_to_write')"
          color="secondary"
          icon="i-lucide-pen-line"
          :to="signInToReview"
          class="mt-1.5 min-h-11"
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
      :user-product-review="userProductReview"
      :user-had-reviewed="userHadReviewed"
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
  origin: "Κάθε κριτική ελέγχεται από το κατάστημα πριν δημοσιευτεί. Όποια έχει την ένδειξη «Επαληθευμένη αγορά» είναι από πελάτη που αγόρασε και παρέλαβε το προϊόν από εμάς· για τις υπόλοιπες δεν το έχουμε επιβεβαιώσει."
  write_review: Γράψε κριτική
  update_review: Ενημέρωση κριτικής
  sign_in_to_write: Συνδέσου για να γράψεις κριτική
en:
  title: Reviews
  origin: 'The store checks every review before publishing it. A review marked "Verified purchase" is from a customer who bought and received the product from us; for the others we have not confirmed this.'
  write_review: Write a review
  update_review: Update your review
  sign_in_to_write: Sign in to write a review
</i18n>
