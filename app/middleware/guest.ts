/**
 * A page for guests (sign-in, sign-up, a password reset, the second step of a
 * sign-in) has nothing for a shopper who is signed in: they go to the page of
 * the account that asked for the sign-in (`next`), else to their account.
 * A `next` that anybody can open is the page whose sign-in link they pressed
 * before it knew them: back there they would see the same link again.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const nuxtApp = useNuxtApp()
  const localePath = useLocalePath()
  const router = useRouter()

  if (!await useSignedIn()()) return

  log.info('auth', 'Guest redirect')
  const next = returnPath(to.query.next)
  const asked = next && isRouteProtected(String(nuxtApp.$routeBaseName(router.resolve(next)))) ? next : undefined
  return nuxtApp.runWithContext(() => navigateTo(asked ?? localePath(RedirectToURLs.LOGIN_REDIRECT_URL)))
})
