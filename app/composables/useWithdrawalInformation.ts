/**
 * What a shopper is told about withdrawing before the order (art. 6(1)(h)
 * and (i) of Directive 2011/83/EU): the period, who pays the return when the
 * store has said, and where the withdrawal function is. One sentence run, in
 * the locked global texts (`withdrawal.*`), for every design's terms notice.
 *
 * The period is Django's own (`withdrawalPeriodDays` of the public settings:
 * the legal minimum, lengthened by `RETURN_WINDOW_DAYS`) and the fees are
 * `RETURN_FEES`, both as `useStoreSettings` reads them. When they could not
 * be read nothing is said of them: the period would be a guess, and a
 * shorter one than the store's own understates what the shopper may do.
 * Without
 * customer accounts there is no order page to withdraw from, so the
 * location sentence names only the link.
 */
export function useWithdrawalInformation() {
  const { t } = useI18n({ useScope: 'global' })
  const { values, withdrawalPeriodDays } = useStoreSettings()
  const customerAccounts = useStoreFeature('customerAccounts')

  return computed(() => {
    const days = withdrawalPeriodDays.value
    const fees = values.value ? returnFees(values.value.returnFees) : null
    return [
      ...(days === null ? [] : [t('withdrawal.period', { days })]),
      ...(fees ? [t(`withdrawal.return_fees_${fees}`)] : []),
      t(customerAccounts.value ? 'withdrawal.notice' : 'withdrawal.notice_no_accounts'),
    ].join(' ')
  })
}
