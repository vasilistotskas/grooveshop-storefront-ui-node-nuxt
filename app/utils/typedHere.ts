/**
 * Whether somebody has typed in the page they are on, from when the app begins to
 * start: `watchTyping` listens, and what it returns answers. What they typed
 * before that is in a field whose value is not the one the server sent.
 */
export function watchTyping(): () => boolean {
  const filled = [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].some(field => field.value !== field.defaultValue)
  let typedAt = filled ? window.location.pathname : undefined
  document.addEventListener('input', () => {
    typedAt = window.location.pathname
  }, { capture: true, passive: true })
  return () => typedAt === window.location.pathname
}
