<script lang="ts" setup>
/**
 * The products the shopper saved, as the same cards the shop lists them
 * with. Each one is a favourite by definition, so the hearts are primed
 * from this list itself — on the server as well as in the browser, so
 * the first client render matches the server's (the shop's lists prime
 * theirs after mount for the opposite reason: there, most products are
 * not favourites). Removing one reloads the list and the tab's count.
 */
const { t } = useStoreI18n('components/Storefront/Account/FavouriteProducts')
useHead({ title: () => t('title') })
const route = useRoute()
const localePath = useLocalePath()

const PAGE_SIZE = 12

const { favourites, status, refresh, page, onRemoved } = await useFavouriteProductsPage({ pageSize: PAGE_SIZE })

useItemListTracking(() => 'favourites', () => 'Favourites', () => favourites.value?.results.map(row => row.product) ?? [], () => (page.value - 1) * PAGE_SIZE)
</script>

<template>
  <div class="flex flex-col gap-6">
    <AccountPageHeader
      :title="t('title')"
      :lead="t('lead')"
    />
    <AccountFavouritesTabs current="products" />

    <div
      v-if="status === 'pending' && !favourites"
      class="
        grid grid-cols-2 gap-4
        lg:grid-cols-3
      "
    >
      <USkeleton
        v-for="index in 3"
        :key="index"
        class="aspect-3/4 rounded-[1.25rem]"
      />
    </div>

    <AccountLoadError
      v-else-if="status === 'error'"
      :message="t('load_error')"
      @retry="() => refresh()"
    />

    <ul
      v-else-if="favourites?.results.length"
      ref="listElement"
      class="
        grid grid-cols-2 gap-4
        lg:grid-cols-3
      "
    >
      <!-- The card is the list item itself (`ProductCard` renders as
           an `<li>`): a second `<li>` around it is closed by the HTML
           parser and the page fails to hydrate (#462). -->
      <ProductCard
        v-for="favourite in favourites.results"
        :key="favourite.id"
        :product="favourite.product"
        @favourite-delete="onRemoved"
      />
    </ul>

    <div
      v-else
      class="
        flex flex-col items-start gap-3 rounded-[1.25rem] bg-default p-6 ring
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
        :label="t('empty.cta')"
        :to="localePath('products')"
        color="neutral"
      />
    </div>

    <UPagination
      v-if="favourites && favourites.count > PAGE_SIZE"
      :page="page"
      :total="favourites.count"
      :items-per-page="PAGE_SIZE"
      :to="(target: number) => ({ query: { ...route.query, page: target > 1 ? target : undefined } })"
      class="self-center"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  title: Αγαπημένα
  lead: Τα προϊόντα και τα άρθρα που αποθήκευσες.
  load_error: Τα αγαπημένα δεν φορτώθηκαν.
  empty:
    title: Κανένα αγαπημένο προϊόν ακόμα
    description: Πάτα την καρδιά σε ένα προϊόν για να το βρίσκεις εδώ.
    cta: Δες τα προϊόντα
en:
  title: Favourites
  lead: The products and posts you saved.
  load_error: Your favourites did not load.
  empty:
    title: No favourite products yet
    description: Tap the heart on a product to keep it here.
    cta: Browse products
</i18n>
