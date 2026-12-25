<script lang="ts" setup>
/** webside's frame around the reviews of the product the page is of, which are the platform's; nothing while the store has reviews off. */
const { product, productName, productReviews, productReviewsEnabled, onReviewChanged } = useProductPage()
</script>

<template>
  <WebsideProductBand v-if="product && productReviewsEnabled">
    <USeparator class="my-10" />

    <ProductReviewsSection
      :product="product"
      :product-name="productName"
      :first-page="productReviews"
      @changed="onReviewChanged"
    />
  </WebsideProductBand>
</template>
