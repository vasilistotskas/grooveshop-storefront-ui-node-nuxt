/**
 * Erases cookies a third-party script set, now. Such a script writes them on
 * the widest domain the browser accepts, which the page cannot read back, so
 * each is erased on the page's host and on every domain above it: the browser
 * ignores the ones it does not hold. `useCookie` erases on one domain only.
 * Browser only.
 */
export function eraseCookies(names: readonly string[]) {
  const labels = window.location.hostname.split('.')
  const domains = labels.map((_, index) => `; Domain=${labels.slice(index).join('.')}`)
  for (const name of names) {
    for (const domain of ['', ...domains]) document.cookie = `${name}=; Max-Age=0; Path=/${domain}`
  }
}
