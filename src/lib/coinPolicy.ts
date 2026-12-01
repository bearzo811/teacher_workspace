/** An effect remembers money actually paid/recovered, so cancellation cannot create debt
 * and reactivating a partially recovered reward cannot issue the same coins twice.
 * Callers must skip unchanged nominal states before invoking this transition. */
export function coinEffectTransition(balance: number, appliedAmount: number, targetAmount: number) {
  const delta = Math.max(targetAmount - appliedAmount, -Math.max(0, balance)) || 0;
  return { delta, balanceAfter: Math.max(0, balance) + delta, appliedAmount: appliedAmount + delta };
}
