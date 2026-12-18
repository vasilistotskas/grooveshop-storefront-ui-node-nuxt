// Viber trims the message at 200 characters. Reserve the URL first.
const VIBER_TEXT_LIMIT = 200

export function shareText(title: string, url: string): string {
  const room = VIBER_TEXT_LIMIT - url.length - 1
  if (!title || room < 1) return url
  if (title.length <= room) return `${title} ${url}`

  // Don't leave half an emoji for encodeURIComponent.
  let prefix = ''
  for (const character of title) {
    if (prefix.length + character.length >= room) break
    prefix += character
  }
  return `${prefix}… ${url}`
}
