/** Markup without Vue's own marks, the ids it generates, the wrappers that say nothing and an empty container. */
export function plainMarkup(html: string): string {
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  const comments = document.createTreeWalker(body, NodeFilter.SHOW_COMMENT)
  const marks: Node[] = []
  while (comments.nextNode()) marks.push(comments.currentNode)
  for (const mark of marks) mark.parentNode!.removeChild(mark)
  for (const element of body.querySelectorAll('*')) {
    for (const { name, value } of [...element.attributes]) if (/^(id|for|aria-[a-z]+)$/.test(name) && value.includes('v-')) element.setAttribute(name, '')
    const silent = element.tagName === 'DIV' && [...element.attributes].every(({ name, value }) => name === 'class' && value === 'grid grid-cols-1')
    if (silent) element.replaceWith(...element.childNodes)
  }
  for (const container of body.querySelectorAll('div[class*="max-w-(--ui-container)"]')) if (container.childElementCount === 0 && !container.textContent.trim()) container.remove()
  return body.innerHTML.replace(/\s+/g, ' ')
}
