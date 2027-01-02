---
paths:
  - "app/composables/useHtmlContent.ts"
  - "app/composables/useSectionVideos.ts"
  - "shared/utils/html.ts"
  - "shared/utils/embeds.ts"
  - "app/plugins/embed-facade.client.ts"
  - "app/components/Blog/**"
  - "app/components/Article/**"
  - "app/components/variants/*/Blog/**"
  - "app/components/PageSection/RichText.vue"
  - "app/components/PageSection/Element/Text.vue"
  - "app/components/Product/{DescriptionPanel,Safety}.vue"
  - "app/components/variants/webside/Product/DescriptionPanel.vue"
  - "app/components/Storefront/{Legal,Info,ProductListing,BlogPost,BlogCategory,BlogAuthor}.vue"
  - "app/components/variants/*/Storefront/{Legal,Info,ProductListing,BlogPost,BlogCategory,BlogAuthor}.vue"
  - "app/components/Storefront/Product/**"
  - "app/components/variants/webside/Storefront/ProductDetail.vue"
  - "app/components/variants/webside/Storefront/Product/**"
  - "app/components/Checkout/{StepPayment,PayWayNote}.vue"
  - "app/components/variants/webside/Checkout/StepPayment.vue"
  - "app/components/PageSection/{Renderer,OpenSlotElements}.vue"
  - "app/composables/{useProductsPage,useBlogPostPage,useBlogAuthorPage,useBlogCategoryPage,useLegalPage,useInfoPage,useCheckoutSuccess,useProductDetail}.ts"
  - "app/composables/useCheckoutForm.ts"
---

# Rich text and the videos in it

Read this before you draw text a store wrote as HTML. YouTube's developer policies bind every page with one
of its players.

`sanitizeRichHtml` (`shared/utils/html.ts`) is the one place an embed becomes a player, for every design.

| The video | What is drawn |
|---|---|
| Django says it is not Made For Kids (`embeddedVideos`, `madeForKids: false`) | A play button, with a line linking YouTube's Terms and Google's Privacy Policy (`video_embed.*`, locked texts) |
| Any other YouTube embed (`null`, missing from the list, playlists) | A link that opens it on YouTube in a new tab, said under its poster (`.embed-external`) with an external-link badge. No player |

- **Every `useHtmlContent().sanitize*` call takes the record's `embeddedVideos`.** A renderer gets them as a
  prop. A builder section reads them with `useSectionVideos()` (`PageSectionRenderer` provides them). Draw no
  rich text without them.
- Take plain text (meta, structured data, "is there anything to draw") from the stored text, not the
  sanitised one, which holds the added line.
- No embed is wider than its column. The facade and player take the iframe's box from `--embed-*`
  variables, and `.rich-embed` caps it at 100% keeping proportion. A percentage height means 16:9.
- Responsive embed codes lay a frame over what follows it. The added lines then go after the positioned
  box in the flow around it, or the facade would cover their links.
- The page editor's canvas says why a video opens on YouTube.
