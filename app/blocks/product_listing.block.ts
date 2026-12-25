import * as z from 'zod'

/** The working part of the pages that list products: the store's products, or a category's. The page says which (`useListingPage`). */
export default defineBlock({
  type: 'product_listing',
  purpose: 'The working part of the page that lists the store\'s products and of every category page: the heading, the links to the categories, the filters, the sorting, the products and the links to the other pages of the list. On a category it is headed by the category\'s name and shows the category\'s texts. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['products', 'products-category'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'products' },
})
