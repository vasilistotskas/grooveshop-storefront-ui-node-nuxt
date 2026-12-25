<script lang="ts" setup>
/**
 * The shopper's reviews, as the boards draw them: one row per review
 * with the product, the stars, where moderation stands, the comment and
 * the store's answer, and a way to edit it. No "write a review" prompts: Django has no list
 * of products waiting for one (PLAN B46).
 *
 * Editing opens the product page's own review sheet, with the review as
 * that page fetches it (`user-product-review`, the detail shape the sheet
 * takes) — one sheet for writing, editing and deleting everywhere; a
 * delete asks there before it happens. Newest or oldest first, and the
 * list pages through the URL.
 */
const { t, locale } = useStoreI18n('components/Storefront/Account/Reviews')
useHead({ title: () => t('title') })
const route = useRoute()
const localePath = useLocalePath()
const { notify } = useApiError()
const { user } = useUserSession()
const { productUrl } = useUrls()

const PAGE_SIZE = 10
const page = computed(() => pageOfQuery(route.query))

const ORDERINGS = { newest: '-createdAt', oldest: 'createdAt' } as const
const ordering = computed(() => Object.values(ORDERINGS).find(value => value === route.query.ordering) ?? ORDERINGS.newest)
const orderingItems = computed(() => Object.entries(ORDERINGS).map(([key, value]) => ({ value, label: t(`ordering.${key}`) })))
const orderingModel = computed({
  get: () => ordering.value,
  set: value => navigateTo({ query: { ...route.query, ordering: value === ORDERINGS.newest ? undefined : value, page: undefined } }),
})

const { data: reviews, status, refresh } = await useApi(`/api/user/account/${user.value?.id}/product-reviews`, {
  method: 'GET',
  query: { page, pageSize: PAGE_SIZE, ordering },
})

// The brief product carries its name already in the page's language
// (Django answers in the `X-Language` it is sent).
const productName = (review: ProductReview) => review.product.name ?? ''

const editing = ref<ProductReviewDetail | null>(null)
const editOpen = ref(false)
const loadingEdit = ref<number | null>(null)

async function edit(review: ProductReview) {
  if (loadingEdit.value !== null) return
  loadingEdit.value = review.id
  try {
    editing.value = await $api<ProductReviewDetail>(`/api/products/reviews/${review.product.id}/user-product-review`, {
      method: 'GET',
    })
    editOpen.value = true
  }
  catch (error) {
    log.error({ action: 'review:load', error })
    notify('Reviews:1', error, { title: t('load_error') })
  }
  finally {
    loadingEdit.value = null
  }
}

async function onChanged() {
  editOpen.value = false
  await refresh()
  // Deleting the last review of a page leaves that page empty (or, for
  // Django, out of range) while earlier pages still hold reviews: go back
  // to the last page that exists rather than say there are none.
  if (page.value > 1 && !reviews.value?.results.length) {
    const count = reviews.value?.count
    const last = Math.max(1, Math.min(page.value - 1, count ? Math.ceil(count / PAGE_SIZE) : page.value - 1))
    await navigateTo({ query: { ...route.query, page: last > 1 ? last : undefined } })
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <AccountPageHeader :title="t('title')">
      <template
        v-if="reviews?.count"
        #actions
      >
        <USelect
          v-model="orderingModel"
          :items="orderingItems"
          :aria-label="t('ordering.label')"
          size="lg"
          class="
            min-h-11 w-full
            sm:w-48
          "
        />
      </template>
    </AccountPageHeader>

    <div
      v-if="status === 'pending' && !reviews"
      class="flex flex-col gap-3"
      aria-hidden="true"
    >
      <USkeleton
        v-for="index in 3"
        :key="index"
        class="h-24 w-full rounded-md"
      />
    </div>

    <AccountLoadError
      v-else-if="status === 'error'"
      :message="t('list_error')"
      @retry="() => refresh()"
    />

    <ul
      v-else-if="reviews?.results.length"
      class="flex flex-col gap-3"
    >
      <li
        v-for="review in reviews.results"
        :key="review.id"
        class="
          flex flex-wrap gap-3 rounded-md bg-default p-4 ring ring-default
          sm:gap-4 sm:p-5
        "
      >
        <span class="size-14 shrink-0 overflow-hidden rounded-sm bg-elevated">
          <ImgWithFallback
            :src="review.product.mainImagePath"
            alt=""
            :width="112"
            :height="112"
            fit="cover"
            loading="lazy"
            class="size-full object-cover"
          />
        </span>
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
          <ULink
            :to="productUrl(review.product.id, review.product.slug)"
            class="
              font-semibold text-highlighted
              hover:underline
            "
          >
            {{ productName(review) }}
          </ULink>
          <div class="flex flex-wrap items-center gap-2">
            <ProductReviewsStars :rate="review.rate" />
            <ProductReviewsStatusBadge :status="review.status" />
          </div>
          <p class="text-sm wrap-anywhere text-toned">
            {{ extractTranslated(review, 'comment', locale) }}
          </p>
        </div>
        <!-- Busy, never disabled: a disabled button loses the focus, and the
             sheet gives it back to what had it as it opened. -->
        <UButton
          :aria-label="t('edit_named', { name: productName(review) })"
          :aria-busy="loadingEdit === review.id"
          :icon="loadingEdit === review.id ? 'i-lucide-loader-circle' : 'i-lucide-pencil'"
          :ui="{ leadingIcon: loadingEdit === review.id ? 'animate-spin' : '' }"
          color="neutral"
          variant="outline"
          square
          class="size-11 shrink-0 justify-center self-start"
          @click="() => edit(review)"
        />
        <!-- A line of its own: beside the picture and the button a phone
             leaves it half the card. From `sm` up it starts where the
             comment does. -->
        <div
          v-if="review.answer"
          class="
            w-full
            sm:ps-18
          "
        >
          <ProductReviewsAnswer :answer="review.answer" />
        </div>
      </li>
    </ul>

    <div
      v-else
      class="
        flex flex-col items-start gap-2 rounded-md bg-default p-6 ring
        ring-default
      "
    >
      <p class="font-semibold text-highlighted">
        {{ t('empty.title') }}
      </p>
      <p class="text-toned">
        {{ t('empty.description') }}
      </p>
      <UButton
        :label="t('empty.browse')"
        :to="localePath('products')"
        color="neutral"
        variant="outline"
        class="mt-2 min-h-11"
      />
    </div>

    <UPagination
      v-if="reviews && reviews.count > PAGE_SIZE"
      :page="page"
      :total="reviews.count"
      :items-per-page="PAGE_SIZE"
      :to="(target: number) => ({ query: { ...route.query, page: target > 1 ? target : undefined } })"
      class="self-center"
    />

    <!-- A sheet per review: one kept for the next would open on the stars
         and the words of the last. -->
    <LazyProductReview
      v-if="editing"
      :key="editing.id"
      v-model:open="editOpen"
      :user-product-review="editing"
      :user-had-reviewed="true"
      :product="editing.product"
      :product-name="extractTranslated(editing.product, 'name', locale) ?? ''"
      @update-existing-review="onChanged"
      @delete-existing-review="onChanged"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  title: Οι κριτικές μου
  list_error: Οι κριτικές σου δεν φορτώθηκαν.
  edit_named: Επεξεργασία της κριτικής για «{name}»
  load_error: Η κριτική δεν άνοιξε για επεξεργασία
  ordering:
    label: Ταξινόμηση κριτικών
    newest: Πρώτες οι πιο πρόσφατες
    oldest: Πρώτες οι παλαιότερες
  empty:
    title: Καμία κριτική ακόμα
    description: Όταν γράψεις κριτική για ένα προϊόν που έχεις αγοράσει, θα τη βρίσκεις εδώ.
    browse: Δες τα προϊόντα
en:
  title: My reviews
  list_error: Your reviews did not load.
  edit_named: Edit your review of “{name}”
  load_error: The review did not open for editing
  ordering:
    label: Sort reviews
    newest: Newest first
    oldest: Oldest first
  empty:
    title: No reviews yet
    description: When you review a product you have bought, you will find it here.
    browse: Browse products
</i18n>
