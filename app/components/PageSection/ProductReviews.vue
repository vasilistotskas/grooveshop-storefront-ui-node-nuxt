<script lang="ts" setup>
/** The reviews of the product the page is of (`product_reviews`); nothing while the store has reviews off. */
const { product, productName, productReviews, productReviewsEnabled, onReviewChanged } = useProductPage()
</script>

<template>
  <PageSectionBand
    v-if="product && productReviewsEnabled"
    surface="muted"
  >
    <ProductReviewsSection
      :product="product"
      :product-name="productName"
      :first-page="productReviews"
      @changed="onReviewChanged"
    />
  </PageSectionBand>
</template>
