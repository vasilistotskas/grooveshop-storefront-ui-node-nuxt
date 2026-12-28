/**
 * The `useAsyncData` keys that hold one shopper's data and no user id: the
 * account's standing (tier, points, business account), the unseen
 * notifications' count, the loyalty balance and history and the referral code.
 */
export const ACCOUNT_DATA_KEYS = ['account-quick-menu-summary', 'account-summary', 'unseenNotificationsCount', 'loyalty-summary', 'loyalty-transactions', 'loyalty-referral']

/**
 * Drops what the tab keeps of the signed-in shopper. The one list, for both
 * ways they leave it: a sign-out (`plugins/auth.ts`) and another shopper
 * taking their place (`plugins/setup.ts`). The cart is apart: `setup.ts` lets
 * it go in both.
 */
export function useForgetShopper() {
  const { clearAuthState } = useAuthStore()
  const { clearAccountState } = useUserStore()
  const { clearNotificationsState } = useUserNotificationStore()

  return () => {
    clearAuthState()
    clearAccountState()
    clearNotificationsState()
    clearNuxtData(ACCOUNT_DATA_KEYS)
    clearNuxtState([MARKETING_OPT_OUT_STATE, ADDED_EMAIL_STATE, STORE_FORMS_STATE])
  }
}
