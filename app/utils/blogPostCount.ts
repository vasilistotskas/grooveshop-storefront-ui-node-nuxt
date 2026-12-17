export type { ButtonProps } from '#ui/types'

/** Keep the visible count in the accessible name (WCAG 2.5.3, Label in Name). */
export function blogPostCount(count: number, text: string, withCount: string) {
  const name = count > 0 ? withCount : text
  return { 'label': count > 0 ? String(count) : undefined, 'aria-label': name, 'title': name }
}

export function blogCommentCount(count: number, t: ReturnType<typeof useI18n>['t']) {
  return blogPostCount(count, t('comments.label'), t('comments.count', { count }))
}
