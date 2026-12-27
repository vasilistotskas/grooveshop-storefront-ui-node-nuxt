/**
 * A page for guests (sign-in, sign-up, a password reset, the second step of a
 * sign-in) has nothing for a shopper who is signed in: they go to the page of
 * the account that asked for the sign-in (`next`), or back to the place of a
 * page whose invitation they pressed before it knew them (`authLink`'s `hash`:
 * the reviews of a product), else to their account. A `next` that anybody can
 * open and that names no place is only the page they pressed the account link
 * on: it is their account they asked for.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const nuxtApp = useNuxtApp()
  const localePath = useLocalePath()
  const router = useRouter()

  if (!await useSignedInAt(to)()) return

  log.info('auth', 'Guest redirect')
  const next = returnPath(to.query.next)
  const asked = next && router.resolve(next)
  const followed = asked && asked.matched.length > 0 && (asked.hash || isRouteProtected(String(nuxtApp.$routeBaseName(asked)))) ? next : undefined
  return nuxtApp.runWithContext(() => navigateTo(followed ?? localePath(RedirectToURLs.LOGIN_REDIRECT_URL)))
})
