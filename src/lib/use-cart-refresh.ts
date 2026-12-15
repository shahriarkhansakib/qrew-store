import { useEffect, useState } from 'react';
import { useApp, useCartLines } from './app-context';
import { checkLines, isBlocking, type LineStatuses, pricesToSave } from './cart-refresh';

/**
 * On mount, re-fetches the cart's products, saves changed prices into the cart and reports what changed.
 * `blocked` is true while any line is gone or sold out: those must be removed before ordering.
 */
export function useCartRefresh() {
  const { api, cart } = useApp();
  const lines = useCartLines();
  const [checking, setChecking] = useState(cart.getSnapshot().length > 0);
  const [statuses, setStatuses] = useState<LineStatuses>({});
  const [round, setRound] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `round` re-runs the check on demand
  useEffect(() => {
    const snapshot = cart.getSnapshot();
    if (snapshot.length === 0) {
      setChecking(false);
      return;
    }
    let current = true;
    setChecking(true);
    checkLines(snapshot, api).then((result) => {
      if (!current) return;
      cart.updatePrices(pricesToSave(result));
      setStatuses(result);
      setChecking(false);
    });
    return () => {
      current = false;
    };
  }, [api, cart, round]);

  return {
    checking,
    statuses,
    blocked: lines.some((line) => isBlocking(statuses[line.variantId])),
    unchecked: lines.some((line) => statuses[line.variantId]?.kind === 'unchecked'),
    recheck: () => setRound((count) => count + 1),
  };
}
