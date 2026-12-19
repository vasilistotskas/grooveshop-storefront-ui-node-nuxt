/**
 * Composable for tracking view counts on products and blog posts
 *
 * Client-side only, fire-and-forget: fires a POST and logs any error.
 * Never on a page builder surface (`useBuilderSurface`): the editor's
 * preview and a share link draw a real post or product, and are no
 * shopper's view of it. Call it in a setup, where the surface is read.
 *
 * @example
 * ```vue
 * <script setup>
 * const { trackView } = useViewCount()
 * trackView('product', productId)
 * trackView('blog', blogPostId)
 * </script>
 * ```
 */
export const useViewCount = () => {
  const builderSurface = useBuilderSurface()
  /**
   * Track a view for a product or blog post (client-side only, fire-and-forget).
   *
   * @param entityType - 'product' or 'blog'
   * @param entityId - ID of the entity to track
   */
  const trackView = (entityType: 'product' | 'blog', entityId: number) => {
    // Determine the API endpoint based on entity type
    const endpoint = entityType === 'product'
      ? `/api/products/${entityId}/update-view-count`
      : `/api/blog/posts/${entityId}/update-view-count`

    if (import.meta.client && !builderSurface) {
      $api(endpoint, { method: 'POST' }).catch(error =>
        log.error({ action: `viewCount:${entityType}`, error }),
      )
    }
  }

  return {
    trackView,
  }
}
