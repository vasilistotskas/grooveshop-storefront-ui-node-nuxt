/** No structured data states an end date for a price that the store did not set (`dropInventedPriceEndDate`). */
export default defineNuxtPlugin({
  name: 'schema-price-end-date',
  setup() {
    dropInventedPriceEndDate(injectHead())
  },
})
